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

  it('can count per caller instead of per IP', async () => {
    const app = express();
    app.get(
      '/limited',
      createRateLimiter({
        windowMs: 60_000,
        limit: 1,
        message: 'Slow down',
        keyGenerator: (req) => req.get('x-caller'),
      }),
      (_req, res) => res.json({ ok: true }),
    );
    app.use(errorHandler);

    // Same IP, different callers: each has its own quota.
    await request(app).get('/limited').set('x-caller', 'a').expect(200);
    await request(app).get('/limited').set('x-caller', 'b').expect(200);
    await request(app).get('/limited').set('x-caller', 'a').expect(429);
  });
});
