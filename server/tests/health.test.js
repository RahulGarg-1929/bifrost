import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectTestDb } from './helpers/db.js';

const app = createApp();

describe('GET /healthz', () => {
  it('reports that the process is alive, with the running commit and a request id', async () => {
    const res = await request(app).get('/healthz').expect(200);

    expect(res.body).toMatchObject({ status: 'ok', commit: expect.any(String) });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('GET /readyz', () => {
  it('is ready when the database answers a ping', async () => {
    const res = await request(app).get('/readyz').expect(200);

    expect(res.body).toMatchObject({ status: 'ready' });
  });

  it('returns 503 in the standard error shape when the database is down', async () => {
    await mongoose.disconnect();
    try {
      const res = await request(app).get('/readyz').expect(503);

      expect(res.body.error).toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database is not reachable',
        requestId: res.headers['x-request-id'],
      });
    } finally {
      await connectTestDb();
    }
  });
});

describe('API edge behaviour', () => {
  it('answers GET /api/v1', async () => {
    const res = await request(app).get('/api/v1').expect(200);

    expect(res.body).toEqual({ data: { name: 'bifrost', version: 'v1' } });
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist').expect(404);

    expect(res.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Route GET /api/v1/does-not-exist not found',
    });
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/v1')
      .set('Content-Type', 'application/json')
      .send('{"broken": ')
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Request body is not valid JSON',
    });
  });

  it('returns 413 for a body over the 100 kB limit', async () => {
    const res = await request(app)
      .post('/api/v1')
      .send({ padding: 'x'.repeat(110 * 1024) })
      .expect(413);

    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('sends security headers and hides the framework', async () => {
    const res = await request(app).get('/healthz');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
