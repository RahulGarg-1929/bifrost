import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Incident } from '../src/modules/incidents/incident.model.js';
import { signedInAgent } from './helpers/auth.js';
import { projectWithKey } from './helpers/project.js';

const app = createApp();
const MISSING_ID = '64b7f0c2a1b2c3d4e5f60718';

let agent;
let project;
let auth;
let base;

beforeEach(async () => {
  ({ agent } = await signedInAgent(app));
  ({ project, auth } = await projectWithKey(agent));
  base = `/api/v1/projects/${project.id}/incidents`;
});

const incident = (overrides = {}) => ({
  title: 'Checkout returns 500s',
  severity: 'sev2',
  environment: 'production',
  ...overrides,
});

async function createIncident(overrides) {
  const res = await agent.post(base).send(incident(overrides)).expect(201);
  return res.body.data;
}

async function deployment(authorization = auth) {
  const res = await request(app)
    .post('/api/v1/ingest/deployments')
    .set('Authorization', authorization)
    .send({
      externalId: `gh-${Math.random()}`,
      environment: 'production',
      status: 'success',
      deployedAt: '2026-12-10T09:00:00Z',
    })
    .expect(201);
  return res.body.data;
}

describe('POST /projects/:projectId/incidents', () => {
  it('opens an incident that started now', async () => {
    const before = Date.now();
    const created = await createIncident();

    expect(created).toEqual({
      id: expect.any(String),
      title: 'Checkout returns 500s',
      severity: 'sev2',
      status: 'open',
      environment: 'production',
      description: null,
      startedAt: expect.any(String),
      resolvedAt: null,
      durationSeconds: null,
      causedByDeploymentId: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(new Date(created.startedAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('records an incident that is already over, with its duration', async () => {
    const created = await createIncident({
      startedAt: '2026-12-10T10:00:00Z',
      resolvedAt: '2026-12-10T10:45:00Z',
    });
    expect(created).toMatchObject({ status: 'resolved', durationSeconds: 45 * 60 });
  });

  it('links the deployment that caused it', async () => {
    const bad = await deployment();
    const created = await createIncident({ causedByDeploymentId: bad.id });
    expect(created.causedByDeploymentId).toBe(bad.id);
  });

  it('refuses to link a deployment from another project', async () => {
    const other = await projectWithKey(agent, { name: 'Payments' });
    const theirs = await deployment(other.auth);

    const res = await agent.post(base).send(incident({ causedByDeploymentId: theirs.id }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ path: 'causedByDeploymentId' }),
    ]);
  });

  it('rejects a resolution before the start', async () => {
    const res = await agent
      .post(base)
      .send(incident({ startedAt: '2026-12-10T10:00:00Z', resolvedAt: '2026-12-10T09:00:00Z' }))
      .expect(400);
    expect(res.body.error.details).toEqual([
      { path: 'resolvedAt', message: 'Must not be before the incident started' },
    ]);
  });

  it('rejects a resolution in the future', async () => {
    const res = await agent
      .post(base)
      .send(incident({ startedAt: '2026-12-10T10:00:00Z', resolvedAt: '2099-01-01T00:00:00Z' }))
      .expect(400);
    expect(res.body.error.details).toEqual([
      { path: 'resolvedAt', message: 'Cannot be in the future' },
    ]);
  });

  it('rejects a start in the future', async () => {
    const res = await agent
      .post(base)
      .send(incident({ startedAt: '2099-01-01T00:00:00Z' }))
      .expect(400);
    expect(res.body.error.details).toEqual([
      { path: 'startedAt', message: 'Cannot be in the future' },
    ]);
  });

  it.each([
    ['an unknown severity', { severity: 'sev9' }, 'severity'],
    ['an empty title', { title: ' ' }, 'title'],
    ['an environment the project does not have', { environment: 'qa' }, 'environment'],
    ['a status field (status is derived)', { status: 'resolved' }, ''],
  ])('rejects %s', async (_label, overrides, path) => {
    const res = await agent.post(base).send(incident(overrides)).expect(400);
    expect(res.body.error.details.map((d) => d.path)).toContain(path);
  });

  it('is not available on another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    await other.post(base).send(incident()).expect(404);
    await other.get(base).expect(404);
  });
});

describe('PATCH /projects/:projectId/incidents/:incidentId', () => {
  it('resolves an incident, then reopens it', async () => {
    const created = await createIncident({ startedAt: '2026-12-10T10:00:00Z' });

    const resolved = await agent
      .patch(`${base}/${created.id}`)
      .send({ resolvedAt: '2026-12-10T11:30:00Z' })
      .expect(200);
    expect(resolved.body.data).toMatchObject({ status: 'resolved', durationSeconds: 90 * 60 });

    const reopened = await agent
      .patch(`${base}/${created.id}`)
      .send({ resolvedAt: null })
      .expect(200);
    expect(reopened.body.data).toMatchObject({ status: 'open', durationSeconds: null });
  });

  it('checks the timeline against what is already stored', async () => {
    const created = await createIncident({
      startedAt: '2026-12-10T10:00:00Z',
      resolvedAt: '2026-12-10T11:00:00Z',
    });

    // Only startedAt is sent, but it would now come after the stored resolvedAt.
    const res = await agent
      .patch(`${base}/${created.id}`)
      .send({ startedAt: '2026-12-10T12:00:00Z' })
      .expect(400);
    expect(res.body.error.details[0].path).toBe('resolvedAt');
  });

  it('links and unlinks a deployment', async () => {
    const created = await createIncident();
    const bad = await deployment();

    const linked = await agent
      .patch(`${base}/${created.id}`)
      .send({ causedByDeploymentId: bad.id })
      .expect(200);
    expect(linked.body.data.causedByDeploymentId).toBe(bad.id);

    const unlinked = await agent
      .patch(`${base}/${created.id}`)
      .send({ causedByDeploymentId: null })
      .expect(200);
    expect(unlinked.body.data.causedByDeploymentId).toBeNull();
  });

  it('rejects an empty update and an unknown environment', async () => {
    const created = await createIncident();
    await agent.patch(`${base}/${created.id}`).send({}).expect(400);
    await agent.patch(`${base}/${created.id}`).send({ environment: 'qa' }).expect(400);
  });
});

describe('GET /projects/:projectId/incidents', () => {
  beforeEach(async () => {
    await createIncident({ title: 'A', severity: 'sev1', startedAt: '2026-12-01T10:00:00Z' });
    await createIncident({
      title: 'B',
      severity: 'sev3',
      startedAt: '2026-12-02T10:00:00Z',
      resolvedAt: '2026-12-02T11:00:00Z',
    });
    await createIncident({
      title: 'C',
      environment: 'staging',
      startedAt: '2026-12-03T10:00:00Z',
    });
  });

  it('lists newest first with paging information', async () => {
    const res = await agent.get(base).expect(200);
    expect(res.body.data.map((i) => i.title)).toEqual(['C', 'B', 'A']);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 });
  });

  it('filters by status, severity and environment', async () => {
    const titles = async (query) =>
      (await agent.get(`${base}?${query}`).expect(200)).body.data.map((i) => i.title);

    expect(await titles('status=open')).toEqual(['C', 'A']);
    expect(await titles('status=resolved')).toEqual(['B']);
    expect(await titles('severity=sev1')).toEqual(['A']);
    expect(await titles('environment=staging')).toEqual(['C']);
  });
});

describe('single incident routes', () => {
  it('returns and deletes an incident', async () => {
    const created = await createIncident();
    await agent.get(`${base}/${created.id}`).expect(200);
    await agent.delete(`${base}/${created.id}`).expect(204);
    await agent.get(`${base}/${created.id}`).expect(404);
  });

  it('answers 404 for an incident of another project', async () => {
    const created = await createIncident();
    const other = await projectWithKey(agent, { name: 'Payments' });

    await agent.get(`/api/v1/projects/${other.project.id}/incidents/${created.id}`).expect(404);
    await agent.get(`${base}/${MISSING_ID}`).expect(404);
  });
});

describe('related records', () => {
  it('keeps an incident but drops its link when the deployment is deleted', async () => {
    const bad = await deployment();
    const created = await createIncident({ causedByDeploymentId: bad.id });

    await agent.delete(`/api/v1/projects/${project.id}/deployments/${bad.id}`).expect(204);

    const res = await agent.get(`${base}/${created.id}`).expect(200);
    expect(res.body.data.causedByDeploymentId).toBeNull();
  });

  it('deletes incidents with their project', async () => {
    await createIncident();
    await agent.delete(`/api/v1/projects/${project.id}`).expect(204);
    expect(await Incident.countDocuments({ projectId: project.id })).toBe(0);
  });
});

describe('GET /projects/:projectId/incidents/summary', () => {
  const ago = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

  it('sums up the last 30 days by severity, and lists every open incident', async () => {
    const blamed = await deployment();
    await createIncident({ severity: 'sev1', startedAt: ago(10), resolvedAt: ago(9) });
    await createIncident({ severity: 'sev1', startedAt: ago(8), resolvedAt: ago(5) });
    await createIncident({
      severity: 'sev3',
      startedAt: ago(2),
      causedByDeploymentId: blamed.id,
    });
    // Older than 30 days: left out of the table, but still open, so still listed.
    const old = await createIncident({ severity: 'sev2', startedAt: ago(40 * 24) });

    const { data } = (await agent.get(`${base}/summary`).expect(200)).body;

    expect(data.days).toBe(30);
    expect(data.bySeverity).toEqual([
      { severity: 'sev1', count: 2, open: 0, medianRecoverySeconds: 2 * 3600, fromDeployment: 0 },
      { severity: 'sev2', count: 0, open: 0, medianRecoverySeconds: null, fromDeployment: 0 },
      { severity: 'sev3', count: 1, open: 1, medianRecoverySeconds: null, fromDeployment: 1 },
      { severity: 'sev4', count: 0, open: 0, medianRecoverySeconds: null, fromDeployment: 0 },
    ]);
    expect(data.open.map((i) => i.severity)).toEqual(['sev3', 'sev2']);
    expect(data.open[1].id).toBe(old.id);
  });
});
