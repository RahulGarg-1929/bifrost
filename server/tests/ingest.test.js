import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Deployment } from '../src/modules/deployments/deployment.model.js';
import { signedInAgent } from './helpers/auth.js';
import { projectWithKey } from './helpers/project.js';

const app = createApp();
const URL = '/api/v1/ingest/deployments';

const report = (overrides = {}) => ({
  externalId: 'gh-1001-1',
  environment: 'production',
  status: 'success',
  commitSha: 'A1B2C3D4E5F6',
  ref: 'main',
  url: 'https://github.com/acme/checkout/actions/runs/1001',
  committedAt: '2026-12-10T02:00:00Z',
  deployedAt: '2026-12-10T10:30:00+05:30', // 05:00Z, three hours after the commit
  ...overrides,
});

let agent;
let project;
let auth;

beforeEach(async () => {
  ({ agent } = await signedInAgent(app));
  ({ project, auth } = await projectWithKey(agent));
});

const ingest = (body, authorization = auth) =>
  request(app).post(URL).set('Authorization', authorization).send(body);

describe('POST /api/v1/ingest/deployments', () => {
  it('records the deployment for the key’s project', async () => {
    const res = await ingest(report()).expect(201);

    expect(res.body.data).toEqual({
      id: expect.any(String),
      environment: 'production',
      status: 'success',
      source: 'ci',
      externalId: 'gh-1001-1',
      commitSha: 'a1b2c3d4e5f6',
      ref: 'main',
      url: 'https://github.com/acme/checkout/actions/runs/1001',
      committedAt: '2026-12-10T02:00:00.000Z',
      deployedAt: '2026-12-10T05:00:00.000Z',
      leadTimeSeconds: 3 * 60 * 60,
      isHotfix: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('leaves lead time empty when the commit time is unknown', async () => {
    const res = await ingest(report({ committedAt: undefined })).expect(201);
    expect(res.body.data.leadTimeSeconds).toBeNull();
  });

  it('uses the current time when deployedAt is missing', async () => {
    const before = Date.now();
    const res = await ingest(report({ deployedAt: undefined })).expect(201);
    expect(new Date(res.body.data.deployedAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('is idempotent: a retry with the same externalId returns the first record', async () => {
    const first = await ingest(report()).expect(201);
    const retry = await ingest(report({ status: 'failed' })).expect(200);

    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(retry.body.data.id).toBe(first.body.data.id);
    expect(retry.body.data.status).toBe('success'); // the retry changed nothing
    expect(await Deployment.countDocuments({ projectId: project.id })).toBe(1);
  });

  it('stores exactly one deployment when the same report arrives many times at once', async () => {
    await Deployment.init(); // make sure the unique index exists before the race

    const responses = await Promise.all(Array.from({ length: 8 }, () => ingest(report())));

    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 200, 200, 200, 201]);
    expect(new Set(responses.map((r) => r.body.data.id)).size).toBe(1);
    expect(await Deployment.countDocuments({ projectId: project.id })).toBe(1);
  });

  it('treats the same externalId in two projects as two deployments', async () => {
    const other = await projectWithKey(agent, { name: 'Payments' });

    await ingest(report()).expect(201);
    await ingest(report(), other.auth).expect(201);
  });

  it('rejects an environment the project does not have', async () => {
    const res = await ingest(report({ environment: 'qa' })).expect(400);
    expect(res.body.error.details).toEqual([
      {
        location: 'body',
        path: 'environment',
        message: 'Unknown environment. This project has: staging, production',
      },
    ]);
  });

  it.each([
    ['a missing externalId', { externalId: undefined }, 'externalId'],
    ['an unknown status', { status: 'maybe' }, 'status'],
    ['a malformed commit SHA', { commitSha: 'not-a-sha' }, 'commitSha'],
    ['a date without a time zone', { deployedAt: '2026-12-10' }, 'deployedAt'],
    ['a deployment in the future', { deployedAt: '2099-01-01T00:00:00Z' }, 'deployedAt'],
    [
      'a commit after the deployment',
      { committedAt: '2026-12-10T12:00:00Z', deployedAt: '2026-12-10T11:00:00Z' },
      'committedAt',
    ],
    ['an unknown field', { projectId: 'abc' }, ''],
  ])('rejects %s', async (_label, overrides, path) => {
    const res = await ingest(report(overrides)).expect(400);
    expect(res.body.error.details.map((d) => d.path)).toContain(path);
  });

  it('needs a valid API key, not a session', async () => {
    await request(app).post(URL).send(report()).expect(401);
    await agent.post(URL).send(report()).expect(401);
  });

  it('rejects a revoked key', async () => {
    const keys = await agent.get(`/api/v1/projects/${project.id}/api-keys`).expect(200);
    await agent.delete(`/api/v1/projects/${project.id}/api-keys/${keys.body.data[0].id}`);

    await ingest(report()).expect(401);
  });
});
