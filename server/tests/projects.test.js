import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { ApiKey } from '../src/modules/apiKeys/apiKey.model.js';
import { signedInAgent } from './helpers/auth.js';

const app = createApp();
const MISSING_ID = '64b7f0c2a1b2c3d4e5f60718';

let agent;

beforeEach(async () => {
  ({ agent } = await signedInAgent(app));
});

async function createProject(body = { name: 'Checkout API' }, as = agent) {
  const res = await as.post('/api/v1/projects').send(body).expect(201);
  return res.body.data;
}

describe('authentication', () => {
  it('rejects every project route without a session', async () => {
    await request(app).get('/api/v1/projects').expect(401);
    await request(app).post('/api/v1/projects').send({ name: 'x' }).expect(401);
    await request(app).get(`/api/v1/projects/${MISSING_ID}`).expect(401);
  });
});

describe('POST /api/v1/projects', () => {
  it('creates a project, derives the slug and applies default environments', async () => {
    const project = await createProject({ name: 'Checkout API (v2)' });

    expect(project).toEqual({
      id: expect.any(String),
      name: 'Checkout API (v2)',
      slug: 'checkout-api-v2',
      description: null,
      repoUrl: null,
      environments: ['staging', 'production'],
      publicBadge: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(project).not.toHaveProperty('ownerId');
  });

  it('keeps an explicit slug, environments and repo URL', async () => {
    const project = await createProject({
      name: 'Web',
      slug: 'storefront',
      repoUrl: 'https://github.com/acme/storefront',
      environments: ['preview', 'production'],
    });

    expect(project).toMatchObject({
      slug: 'storefront',
      repoUrl: 'https://github.com/acme/storefront',
      environments: ['preview', 'production'],
    });
  });

  it('answers 409 on the slug field when the owner already uses that slug', async () => {
    await createProject({ name: 'Checkout API' });

    const res = await agent.post('/api/v1/projects').send({ name: 'Checkout API' }).expect(409);
    expect(res.body.error.details).toEqual([
      { path: 'slug', message: 'Already in use. Choose another slug.' },
    ]);
  });

  it('lets two different users use the same slug', async () => {
    const { agent: other } = await signedInAgent(app);

    await createProject({ name: 'Checkout API' });
    await createProject({ name: 'Checkout API' }, other);
  });

  it('rejects bad input with a message per field', async () => {
    const res = await agent
      .post('/api/v1/projects')
      .send({ name: '', slug: 'Not A Slug', repoUrl: 'javascript:alert(1)', environments: [] })
      .expect(400);

    expect(res.body.error.details.map((d) => d.path).sort()).toEqual([
      'environments',
      'name',
      'repoUrl',
      'slug',
    ]);
  });

  it('rejects fields it does not know, such as ownerId', async () => {
    const res = await agent
      .post('/api/v1/projects')
      .send({ name: 'Sneaky', ownerId: MISSING_ID })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/v1/projects', () => {
  it('lists only the signed-in user’s projects, newest first', async () => {
    const { agent: other } = await signedInAgent(app);
    await createProject({ name: 'First' });
    await createProject({ name: 'Second' });
    await createProject({ name: 'Not mine' }, other);

    const res = await agent.get('/api/v1/projects').expect(200);
    expect(res.body.data.map((p) => p.name)).toEqual(['Second', 'First']);
  });
});

describe('GET /api/v1/projects/:projectId', () => {
  it('returns the project to its owner', async () => {
    const project = await createProject();
    const res = await agent.get(`/api/v1/projects/${project.id}`).expect(200);
    expect(res.body.data).toEqual(project);
  });

  it('answers 404, not 403, for another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    const theirs = await createProject({ name: 'Theirs' }, other);

    const res = await agent.get(`/api/v1/projects/${theirs.id}`).expect(404);
    expect(res.body.error.message).toBe('Project not found');
  });

  it('answers 400 for an id that is not an ObjectId', async () => {
    const res = await agent.get('/api/v1/projects/not-an-id').expect(400);
    expect(res.body.error.details).toEqual([
      { location: 'params', path: 'projectId', message: 'Must be a valid id' },
    ]);
  });
});

describe('PATCH /api/v1/projects/:projectId', () => {
  it('changes only the fields that were sent', async () => {
    const project = await createProject({ name: 'Old', environments: ['dev', 'production'] });

    const res = await agent
      .patch(`/api/v1/projects/${project.id}`)
      .send({ name: 'New', description: 'Payments service' })
      .expect(200);

    expect(res.body.data).toMatchObject({
      name: 'New',
      description: 'Payments service',
      slug: project.slug,
      // A default must not sneak in and reset this.
      environments: ['dev', 'production'],
    });
  });

  it('clears an optional field with null', async () => {
    const project = await createProject({ name: 'Web', repoUrl: 'https://github.com/a/b' });
    const res = await agent
      .patch(`/api/v1/projects/${project.id}`)
      .send({ repoUrl: null })
      .expect(200);
    expect(res.body.data.repoUrl).toBeNull();
  });

  it('rejects an empty update', async () => {
    const project = await createProject();
    await agent.patch(`/api/v1/projects/${project.id}`).send({}).expect(400);
  });

  it('answers 409 when renaming the slug to one already in use', async () => {
    await createProject({ name: 'Taken' });
    const project = await createProject({ name: 'Other' });

    await agent.patch(`/api/v1/projects/${project.id}`).send({ slug: 'taken' }).expect(409);
  });

  it('cannot change another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    const theirs = await createProject({ name: 'Theirs' }, other);

    await agent.patch(`/api/v1/projects/${theirs.id}`).send({ name: 'Mine now' }).expect(404);
  });
});

describe('DELETE /api/v1/projects/:projectId', () => {
  it('deletes the project and its API keys', async () => {
    const project = await createProject();
    await agent.post(`/api/v1/projects/${project.id}/api-keys`).send({ name: 'CI' }).expect(201);

    await agent.delete(`/api/v1/projects/${project.id}`).expect(204);

    await agent.get(`/api/v1/projects/${project.id}`).expect(404);
    expect(await ApiKey.countDocuments({ projectId: project.id })).toBe(0);
  });

  it('cannot delete another user’s project', async () => {
    const { agent: other } = await signedInAgent(app);
    const theirs = await createProject({ name: 'Theirs' }, other);

    await agent.delete(`/api/v1/projects/${theirs.id}`).expect(404);
    await other.get(`/api/v1/projects/${theirs.id}`).expect(200);
  });
});
