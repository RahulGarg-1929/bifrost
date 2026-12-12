import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { requireApiKey } from '../src/middleware/requireApiKey.js';
import { ApiKey } from '../src/modules/apiKeys/apiKey.model.js';
import { hashApiKey } from '../src/modules/apiKeys/apiKeys.service.js';
import { signedInAgent } from './helpers/auth.js';

const app = createApp();

let agent;
let project;
let keysUrl;

beforeEach(async () => {
  ({ agent } = await signedInAgent(app));
  const res = await agent.post('/api/v1/projects').send({ name: 'Checkout API' }).expect(201);
  project = res.body.data;
  keysUrl = `/api/v1/projects/${project.id}/api-keys`;
});

async function createKey(name = 'GitHub Actions') {
  const res = await agent.post(keysUrl).send({ name }).expect(201);
  return res.body.data;
}

describe('POST /projects/:projectId/api-keys', () => {
  it('returns the full key once, with a short prefix to recognise it by', async () => {
    const created = await createKey();

    expect(created).toEqual({
      id: expect.any(String),
      name: 'GitHub Actions',
      prefix: created.key.slice(0, 12),
      key: expect.stringMatching(/^bfr_[A-Za-z0-9_-]{43}$/),
      lastUsedAt: null,
      revokedAt: null,
      createdAt: expect.any(String),
    });
  });

  it('stores only a SHA-256 hash of the key', async () => {
    const created = await createKey();

    const stored = await ApiKey.findById(created.id).select('+keyHash').lean();
    expect(stored.keyHash).toBe(hashApiKey(created.key));
    expect(JSON.stringify(stored)).not.toContain(created.key);
  });

  it('requires a name', async () => {
    await agent.post(keysUrl).send({}).expect(400);
  });

  it('is not available on another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    await other.post(keysUrl).send({ name: 'Stolen' }).expect(404);
    await other.get(keysUrl).expect(404);
  });
});

describe('GET /projects/:projectId/api-keys', () => {
  it('lists keys newest first and never includes the secret', async () => {
    await createKey('First');
    await createKey('Second');

    const res = await agent.get(keysUrl).expect(200);
    expect(res.body.data.map((k) => k.name)).toEqual(['Second', 'First']);
    for (const key of res.body.data) {
      expect(key).not.toHaveProperty('key');
      expect(key).not.toHaveProperty('keyHash');
    }
  });
});

describe('DELETE /projects/:projectId/api-keys/:keyId', () => {
  it('revokes the key and keeps the record', async () => {
    const created = await createKey();

    const res = await agent.delete(`${keysUrl}/${created.id}`).expect(200);
    expect(res.body.data.revokedAt).toEqual(expect.any(String));
  });

  it('is safe to repeat and keeps the first revocation time', async () => {
    const created = await createKey();

    const first = await agent.delete(`${keysUrl}/${created.id}`).expect(200);
    const second = await agent.delete(`${keysUrl}/${created.id}`).expect(200);
    expect(second.body.data.revokedAt).toBe(first.body.data.revokedAt);
  });

  it('answers 404 for a key that belongs to a different project', async () => {
    const created = await createKey();
    const other = await agent.post('/api/v1/projects').send({ name: 'Other' }).expect(201);

    await agent.delete(`/api/v1/projects/${other.body.data.id}/api-keys/${created.id}`).expect(404);
  });

  it('answers 400 for a malformed key id', async () => {
    const res = await agent.delete(`${keysUrl}/nope`).expect(400);
    expect(res.body.error.details[0]).toMatchObject({ location: 'params', path: 'keyId' });
  });
});

describe('requireApiKey', () => {
  // A tiny app with one protected route, standing in for the CI endpoints of the next PR.
  const probe = express();
  probe.get('/probe', requireApiKey, (req, res) => res.json({ projectId: req.project.id }));
  probe.use(errorHandler);

  it('lets a valid key through and loads its project', async () => {
    const { key } = await createKey();

    const res = await request(probe).get('/probe').set('Authorization', `Bearer ${key}`);
    expect(res.status).toBe(200);
    expect(res.body.projectId).toBe(project.id);
  });

  it('records when the key was last used', async () => {
    const created = await createKey();
    await request(probe).get('/probe').set('Authorization', `Bearer ${created.key}`).expect(200);

    const res = await agent.get(keysUrl).expect(200);
    expect(res.body.data[0].lastUsedAt).toEqual(expect.any(String));
  });

  it.each([
    ['no header', undefined],
    ['the wrong scheme', 'Basic dXNlcjpwYXNz'],
    ['a malformed key', 'Bearer bfr_tooshort'],
    ['an unknown key', `Bearer bfr_${'A'.repeat(43)}`],
  ])('answers 401 for %s', async (_label, header) => {
    const req = request(probe).get('/probe');
    if (header) req.set('Authorization', header);

    const res = await req.expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('answers 401 once the key is revoked', async () => {
    const created = await createKey();
    await agent.delete(`${keysUrl}/${created.id}`).expect(200);

    await request(probe).get('/probe').set('Authorization', `Bearer ${created.key}`).expect(401);
  });

  it('answers 401 once the project is deleted', async () => {
    const { key } = await createKey();
    await agent.delete(`/api/v1/projects/${project.id}`).expect(204);

    await request(probe).get('/probe').set('Authorization', `Bearer ${key}`).expect(401);
  });

  it('answers 401 for a key whose project vanished without it', async () => {
    // A project delete removes children first, so this only happens if one stops half way.
    const { key } = await createKey();
    await mongoose.connection.collection('projects').deleteOne({
      _id: new mongoose.Types.ObjectId(project.id),
    });

    const res = await request(probe).get('/probe').set('Authorization', `Bearer ${key}`);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid or revoked API key');
  });
});
