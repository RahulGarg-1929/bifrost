import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signedInAgent } from './helpers/auth.js';
import { projectWithKey } from './helpers/project.js';

const app = createApp();
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const ago = (ms) => new Date(Date.now() - ms).toISOString();

let agent;
let project;
let auth;
let base;
let counter = 0;

beforeEach(async () => {
  ({ agent } = await signedInAgent(app));
  ({ project, auth } = await projectWithKey(agent));
  base = `/api/v1/projects/${project.id}`;
});

async function report(fields) {
  const res = await request(app)
    .post('/api/v1/ingest/deployments')
    .set('Authorization', auth)
    .send({
      externalId: `run-${++counter}`,
      environment: 'production',
      status: 'success',
      ...fields,
    })
    .expect(201);
  return res.body.data;
}

describe('GET /projects/:projectId/metrics', () => {
  it('computes the five DORA metrics for production over the last 30 days', async () => {
    // Day -10: a 2-hour change, delivered.
    await report({ deployedAt: ago(10 * DAY_MS), committedAt: ago(10 * DAY_MS + 2 * HOUR_MS) });
    // Day -5: a 4-hour change that caused an incident lasting 30 minutes...
    const bad = await report({
      deployedAt: ago(5 * DAY_MS),
      committedAt: ago(5 * DAY_MS + 4 * HOUR_MS),
    });
    await agent
      .post(`${base}/incidents`)
      .send({
        title: 'Checkout errors',
        severity: 'sev2',
        environment: 'production',
        causedByDeploymentId: bad.id,
        startedAt: ago(5 * DAY_MS - 10 * 60 * 1000),
        resolvedAt: ago(5 * DAY_MS - 40 * 60 * 1000),
      })
      .expect(201);
    // ...and an unplanned hotfix an hour later.
    await report({ deployedAt: ago(5 * DAY_MS - HOUR_MS), isHotfix: true });
    // Day -1: a deploy that failed outright and has not been fixed yet.
    await report({ deployedAt: ago(DAY_MS), status: 'failed' });
    // Noise that must be ignored: staging, and production 40 days ago.
    await report({ deployedAt: ago(2 * DAY_MS), environment: 'staging', status: 'failed' });
    await report({ deployedAt: ago(40 * DAY_MS) });

    const res = await agent.get(`${base}/metrics`).expect(200);
    const { data } = res.body;

    expect(data.environment).toBe('production');
    expect(data.days).toBe(30);
    expect(data.metrics).toEqual({
      deploymentFrequency: { total: 4, perWeek: 0.93 },
      changeLeadTime: { medianSeconds: 3 * 60 * 60, sampleSize: 2 },
      changeFailRate: { rate: 0.5, failed: 2, total: 4 },
      failedDeploymentRecoveryTime: { medianSeconds: 30 * 60, recovered: 1, unresolved: 1 },
      deploymentReworkRate: { rate: 0.25, rework: 1, total: 4 },
    });
    expect(data.previous.deploymentFrequency.total).toBe(1);
    expect(data.series).toHaveLength(30);
    expect(data.series.reduce((sum, day) => sum + day.deployments, 0)).toBe(4);
    // Four deployments are too few for any insight rule to call a pattern.
    expect(data.insights).toEqual([]);

    // The trend steps through the window 5 days at a time, oldest first, and its points add
    // up to the whole window.
    expect(data.trend).toHaveLength(6);
    expect(data.trend[0].from).toBe(data.window.from);
    expect(data.trend.at(-1).to).toBe(data.window.to);
    expect(
      data.trend.reduce((sum, point) => sum + point.metrics.deploymentFrequency.total, 0),
    ).toBe(4);
    // Day -1's failed deploy lands in the newest step: one of one failed there.
    expect(data.trend.at(-1).metrics.changeFailRate).toEqual({ rate: 1, failed: 1, total: 1 });
  });

  it('lists the deployments behind the numbers, with why each failure counts', async () => {
    const good = await report({
      deployedAt: ago(10 * DAY_MS),
      committedAt: ago(10 * DAY_MS + 2 * HOUR_MS),
    });
    const blamed = await report({ deployedAt: ago(5 * DAY_MS) });
    await agent
      .post(`${base}/incidents`)
      .send({
        title: 'Checkout errors',
        severity: 'sev2',
        environment: 'production',
        causedByDeploymentId: blamed.id,
        startedAt: ago(5 * DAY_MS - 10 * 60 * 1000),
        resolvedAt: ago(5 * DAY_MS - 40 * 60 * 1000),
      })
      .expect(201);
    await report({ deployedAt: ago(DAY_MS), status: 'rolled_back' });
    await report({ deployedAt: ago(40 * DAY_MS) });

    const { data } = (await agent.get(`${base}/metrics`).expect(200)).body;

    expect(data.timeline).toHaveLength(data.metrics.deploymentFrequency.total);
    expect(data.timeline.map((d) => d.cause)).toEqual([null, 'incident', 'status']);
    expect(data.timeline.filter((d) => d.failed)).toHaveLength(data.metrics.changeFailRate.failed);
    expect(data.timeline[0]).toMatchObject({ id: good.id, leadSeconds: 2 * 60 * 60 });
    expect(data.timeline[1].recoverySeconds).toBe(30 * 60);
    expect(data.timeline[1].incidents).toEqual([
      expect.objectContaining({ title: 'Checkout errors', severity: 'sev2' }),
    ]);
    // Not fixed yet: counted as failed, not timed.
    expect(data.timeline[2].recoverySeconds).toBeNull();
  });

  it('returns nulls rather than zeros when there is no data', async () => {
    const res = await agent.get(`${base}/metrics`).expect(200);
    expect(res.body.data.metrics.changeFailRate.rate).toBeNull();
    expect(res.body.data.metrics.changeLeadTime.medianSeconds).toBeNull();
    expect(res.body.data.metrics.deploymentFrequency.total).toBe(0);
  });

  it('supports a 90-day window and another environment', async () => {
    await report({ deployedAt: ago(60 * DAY_MS), environment: 'staging' });

    const res = await agent.get(`${base}/metrics?days=90&environment=staging`).expect(200);
    expect(res.body.data).toMatchObject({ days: 90, environment: 'staging' });
    expect(res.body.data.metrics.deploymentFrequency.total).toBe(1);
    expect(res.body.data.series).toHaveLength(90);
    // 10-day steps over 90 days.
    expect(res.body.data.trend).toHaveLength(9);
  });

  it('uses whole UTC days that end tonight', async () => {
    const res = await agent.get(`${base}/metrics`).expect(200);
    const { window, previousWindow } = res.body.data;

    expect(window.to).toMatch(/T00:00:00\.000Z$/);
    expect(new Date(window.to) - new Date(window.from)).toBe(30 * DAY_MS);
    expect(previousWindow.to).toBe(window.from);
  });

  it('defaults to the last environment when the project has no production', async () => {
    const other = await agent
      .post('/api/v1/projects')
      .send({ name: 'Internal tool', environments: ['dev', 'live'] })
      .expect(201);

    const res = await agent.get(`/api/v1/projects/${other.body.data.id}/metrics`).expect(200);
    expect(res.body.data.environment).toBe('live');
  });

  it('rejects windows the dashboard does not offer and unknown environments', async () => {
    const days = await agent.get(`${base}/metrics?days=7`).expect(400);
    expect(days.body.error.details[0]).toMatchObject({ location: 'query', path: 'days' });

    const env = await agent.get(`${base}/metrics?environment=qa`).expect(400);
    expect(env.body.error.details[0]).toMatchObject({ location: 'query', path: 'environment' });
  });

  it('is not available on another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    await other.get(`${base}/metrics`).expect(404);
  });
});
