import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';

describe('createRateLimiter', () => {
  it('returns 429 in the standard error shape once the limit is used up', async () => {
    const app = express();
    app.get(
      '/limited',
      createRateLimiter({ windowMs: 60_000, limit: 2, message: 'Slow down' }),
      (_req, res) => res.json({ ok: true }),
    );
    app.use(errorHandler);

    await request(app).get('/limited').expect(200);
    await request(app).get('/limited').expect(200);
    const res = await request(app).get('/limited').expect(429);

    expect(res.body.error).toEqual({ code: 'RATE_LIMITED', message: 'Slow down' });
    expect(res.headers.ratelimit).toBeDefined();
  });
});
