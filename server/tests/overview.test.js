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
let counter = 0;

beforeEach(async () => {
  ({ agent } = await signedInAgent(app));
});

function report(auth, fields) {
  return request(app)
    .post('/api/v1/ingest/deployments')
    .set('Authorization', auth)
    .send({
      externalId: `run-${++counter}`,
      environment: 'production',
      status: 'success',
      ...fields,
    })
    .expect(201)
    .then((res) => res.body.data);
}

describe('GET /api/v1/projects/overview', () => {
  it('needs a session', async () => {
    await request(app).get('/api/v1/projects/overview').expect(401);
  });

  it('gives each project its level, daily deployments, latest deployment and open incidents', async () => {
    const { project, auth } = await projectWithKey(agent);
    await report(auth, { deployedAt: ago(3 * DAY_MS), committedAt: ago(3 * DAY_MS + HOUR_MS) });
    const latest = await report(auth, {
      environment: 'staging',
      status: 'failed',
      commitSha: 'abcdef1',
      deployedAt: ago(HOUR_MS),
    });
    await agent
      .post(`/api/v1/projects/${project.id}/incidents`)
      .send({
        title: 'Errors',
        severity: 'sev2',
        environment: 'production',
        startedAt: ago(HOUR_MS),
      })
      .expect(201);

    const res = await agent.get('/api/v1/projects/overview').expect(200);

    expect(res.body.data).toHaveLength(1);
    const [overview] = res.body.data;
    expect(overview).toMatchObject({
      projectId: project.id,
      environment: 'production',
      days: 30,
      deployments: 1,
      lastDeployment: {
        environment: 'staging',
        status: 'failed',
        commitSha: 'abcdef1',
        deployedAt: latest.deployedAt,
      },
      openIncidents: 1,
    });
    // The one production deployment in the window, trimmed for the dial.
    expect(overview.timeline).toHaveLength(1);
    expect(overview.timeline[0]).toEqual({
      deployedAt: expect.any(String),
      failed: expect.any(Boolean),
      isHotfix: false,
      leadSeconds: overview.timeline[0].leadSeconds,
      recoverySeconds: overview.timeline[0].recoverySeconds,
    });
    // One deployment in 30 days is exactly once a month, the Medium line (the API reports it
    // as 0.23 a week, just under 7 / 30; it was rated Low until that rounding was allowed
    // for). Frequency is still the constraint.
    expect(overview.level).toBe('medium');
    expect(overview.constraint).toBe('deploymentFrequency');
    // The values behind the level come along, with each metric's own level.
    expect(overview.metrics.deploymentFrequency.total).toBe(1);
    expect(overview.levels.deploymentFrequency).toBe('medium');
    expect(overview.series).toHaveLength(30);
    expect(overview.series.reduce((sum, day) => sum + day.deployments, 0)).toBe(1);
  });

  it('says so plainly for a project with no deployments', async () => {
    await agent.post('/api/v1/projects').send({ name: 'Empty' }).expect(201);

    const res = await agent.get('/api/v1/projects/overview').expect(200);

    expect(res.body.data[0]).toMatchObject({
      level: null,
      deployments: 0,
      lastDeployment: null,
      openIncidents: 0,
    });
  });

  it("never shows another user's projects", async () => {
    await projectWithKey(agent);
    const { agent: other } = await signedInAgent(app);

    const res = await other.get('/api/v1/projects/overview').expect(200);
    expect(res.body.data).toEqual([]);
  });
});
