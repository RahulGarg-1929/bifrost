import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Deployment } from '../src/modules/deployments/deployment.model.js';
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
  base = `/api/v1/projects/${project.id}/deployments`;
});

async function ingest(overrides) {
  const res = await request(app)
    .post('/api/v1/ingest/deployments')
    .set('Authorization', auth)
    .send({ environment: 'production', status: 'success', ...overrides })
    .expect(201);
  return res.body.data;
}

describe('POST /projects/:projectId/deployments (manual)', () => {
  it('records a manual deployment without an externalId', async () => {
    const res = await agent
      .post(base)
      .send({ environment: 'staging', status: 'success', isHotfix: true })
      .expect(201);

    expect(res.body.data).toMatchObject({
      environment: 'staging',
      source: 'manual',
      externalId: null,
      isHotfix: true,
    });
  });

  it('allows many manual deployments with no externalId', async () => {
    await agent.post(base).send({ environment: 'staging', status: 'success' }).expect(201);
    await agent.post(base).send({ environment: 'staging', status: 'success' }).expect(201);
  });

  it('answers 409 when a manual deployment reuses an externalId', async () => {
    await ingest({ externalId: 'gh-1-1' });
    const res = await agent
      .post(base)
      .send({ externalId: 'gh-1-1', environment: 'production', status: 'success' })
      .expect(409);
    expect(res.body.error.details).toEqual([{ path: 'externalId', message: 'Already recorded' }]);
  });

  it('is not available on another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    await other.post(base).send({ environment: 'production', status: 'success' }).expect(404);
    await other.get(base).expect(404);
  });
});

describe('GET /projects/:projectId/deployments', () => {
  beforeEach(async () => {
    await ingest({ externalId: 'a', deployedAt: '2026-12-01T10:00:00Z' });
    await ingest({ externalId: 'b', deployedAt: '2026-12-02T10:00:00Z', status: 'failed' });
    await ingest({ externalId: 'c', deployedAt: '2026-12-03T10:00:00Z', environment: 'staging' });
  });

  it('lists newest first with paging information', async () => {
    const res = await agent.get(base).expect(200);
    expect(res.body.data.map((d) => d.externalId)).toEqual(['c', 'b', 'a']);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 });
  });

  it('pages through results without overlap', async () => {
    const page1 = await agent.get(`${base}?limit=2&page=1`).expect(200);
    const page2 = await agent.get(`${base}?limit=2&page=2`).expect(200);

    expect(page1.body.data.map((d) => d.externalId)).toEqual(['c', 'b']);
    expect(page2.body.data.map((d) => d.externalId)).toEqual(['a']);
    expect(page2.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('filters by environment, status and date range', async () => {
    const byEnv = await agent.get(`${base}?environment=staging`).expect(200);
    expect(byEnv.body.data.map((d) => d.externalId)).toEqual(['c']);

    const byStatus = await agent.get(`${base}?status=failed`).expect(200);
    expect(byStatus.body.data.map((d) => d.externalId)).toEqual(['b']);

    const byDate = await agent
      .get(`${base}?from=2026-12-01T12:00:00Z&to=2026-12-02T23:59:59Z`)
      .expect(200);
    expect(byDate.body.data.map((d) => d.externalId)).toEqual(['b']);
  });

  it('only shows this project’s deployments', async () => {
    const other = await projectWithKey(agent, { name: 'Payments' });
    await request(app)
      .post('/api/v1/ingest/deployments')
      .set('Authorization', other.auth)
      .send({ externalId: 'elsewhere', environment: 'production', status: 'success' })
      .expect(201);

    const res = await agent.get(base).expect(200);
    expect(res.body.data.map((d) => d.externalId)).not.toContain('elsewhere');
  });

  it('rejects bad query parameters', async () => {
    const res = await agent
      .get(`${base}?limit=1000&status=maybe&from=2026-12-05T00:00:00Z&to=2026-12-01T00:00:00Z`)
      .expect(400);
    expect(res.body.error.details.map((d) => d.path).sort()).toEqual(['limit', 'status']);
  });

  it('rejects a date range that ends before it starts', async () => {
    const res = await agent
      .get(`${base}?from=2026-12-05T00:00:00Z&to=2026-12-01T00:00:00Z`)
      .expect(400);
    expect(res.body.error.details).toEqual([
      { location: 'query', path: 'from', message: '"from" must be before "to"' },
    ]);
  });
});

describe('single deployment routes', () => {
  it('returns one deployment', async () => {
    const deployment = await ingest({ externalId: 'x' });
    const res = await agent.get(`${base}/${deployment.id}`).expect(200);
    expect(res.body.data.id).toBe(deployment.id);
  });

  it('marks a deployment as rolled back and as a hotfix', async () => {
    const deployment = await ingest({ externalId: 'x' });

    const res = await agent
      .patch(`${base}/${deployment.id}`)
      .send({ status: 'rolled_back', isHotfix: true })
      .expect(200);

    expect(res.body.data).toMatchObject({ status: 'rolled_back', isHotfix: true });
  });

  it('does not let CI facts be edited', async () => {
    const deployment = await ingest({ externalId: 'x' });
    await agent.patch(`${base}/${deployment.id}`).send({ commitSha: 'abcdef1' }).expect(400);
    await agent.patch(`${base}/${deployment.id}`).send({}).expect(400);
  });

  it('deletes a deployment', async () => {
    const deployment = await ingest({ externalId: 'x' });
    await agent.delete(`${base}/${deployment.id}`).expect(204);
    await agent.get(`${base}/${deployment.id}`).expect(404);
  });

  it('answers 404 for a deployment of another project', async () => {
    const deployment = await ingest({ externalId: 'x' });
    const other = await projectWithKey(agent, { name: 'Payments' });

    await agent
      .get(`/api/v1/projects/${other.project.id}/deployments/${deployment.id}`)
      .expect(404);
    await agent.get(`${base}/${MISSING_ID}`).expect(404);
  });
});

describe('deleting the project', () => {
  it('deletes its deployments too', async () => {
    await ingest({ externalId: 'x' });
    await agent.delete(`/api/v1/projects/${project.id}`).expect(204);
    expect(await Deployment.countDocuments({ projectId: project.id })).toBe(0);
  });
});

describe('GET /projects/:projectId/deployments/:id/story', () => {
  const at = (minutes) => new Date(Date.UTC(2026, 11, 10, 10, minutes)).toISOString();

  it('tells a clean deployment apart from a failed one', async () => {
    const clean = await ingest({ externalId: 'clean', deployedAt: at(0) });
    const res = await agent.get(`${base}/${clean.id}/story`).expect(200);
    expect(res.body.data).toEqual({
      failed: false,
      incidents: [],
      recoverySeconds: null,
      fixedBy: null,
    });
  });

  it('follows a deployment from its incident to the fix that recovered it', async () => {
    const bad = await ingest({ externalId: 'bad', deployedAt: at(0) });
    await agent
      .post(`/api/v1/projects/${project.id}/incidents`)
      .send({
        title: 'Broken layout on Safari',
        severity: 'sev3',
        environment: 'production',
        causedByDeploymentId: bad.id,
        startedAt: at(12),
        resolvedAt: at(96),
      })
      .expect(201);
    const hotfix = await ingest({ externalId: 'fix', deployedAt: at(80), isHotfix: true });

    const { data } = (await agent.get(`${base}/${bad.id}/story`).expect(200)).body;
    expect(data.failed).toBe(true);
    expect(data.incidents).toEqual([
      expect.objectContaining({ title: 'Broken layout on Safari', severity: 'sev3' }),
    ]);
    // With an incident, recovery runs from its start to its end: 84 minutes.
    expect(data.recoverySeconds).toBe(84 * 60);
    expect(data.fixedBy).toMatchObject({ id: hotfix.id, isHotfix: true });

    // The list says which deployment caused it.
    const list = (await agent.get(base).expect(200)).body.data;
    expect(list.map((d) => [d.id, d.causedIncidents])).toEqual([
      [hotfix.id, 0],
      [bad.id, 1],
    ]);
  });

  it('times a failed deploy without incidents to the next healthy one', async () => {
    const bad = await ingest({ externalId: 'red', deployedAt: at(0), status: 'failed' });
    await ingest({ externalId: 'also-red', deployedAt: at(10), status: 'rolled_back' });
    const good = await ingest({ externalId: 'green', deployedAt: at(30) });

    const { data } = (await agent.get(`${base}/${bad.id}/story`).expect(200)).body;
    expect(data.recoverySeconds).toBe(30 * 60);
    expect(data.fixedBy.id).toBe(good.id);
  });
});
