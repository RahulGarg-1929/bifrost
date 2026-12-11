import { objectIdSchema, paginationQuerySchema } from '@bifrost/shared';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { validate } from '../src/middleware/validate.js';

const app = express();
app.use(express.json());
app.post(
  '/items/:itemId',
  validate({
    params: z.object({ itemId: objectIdSchema }),
    query: paginationQuerySchema,
    body: z.strictObject({ name: z.string().min(1) }),
  }),
  (req, res) => res.json(req.valid),
);
app.use(errorHandler);

const VALID_ID = '64b7f0c2a1b2c3d4e5f60718';

describe('validate middleware', () => {
  it('puts parsed values on req.valid, with query strings coerced and defaults applied', async () => {
    const res = await request(app)
      .post(`/items/${VALID_ID}?page=2`)
      .send({ name: 'payments-api' })
      .expect(200);

    expect(res.body).toEqual({
      params: { itemId: VALID_ID },
      query: { page: 2, limit: 20 },
      body: { name: 'payments-api' },
    });
  });

  it('reports every problem at once, with where it was found', async () => {
    const res = await request(app)
      .post('/items/not-an-id?limit=500')
      .send({ name: '', extra: true })
      .expect(400);

    const locations = res.body.error.details.map((d) => `${d.location}.${d.path}`);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(locations).toEqual(
      expect.arrayContaining(['params.itemId', 'query.limit', 'body.name', 'body.']),
    );
  });

  it('blocks NoSQL operator injection: an object where a string is expected is rejected', async () => {
    const res = await request(app)
      .post(`/items/${VALID_ID}`)
      .send({ name: { $gt: '' } })
      .expect(400);

    expect(res.body.error.details).toEqual([
      { location: 'body', path: 'name', message: expect.any(String) },
    ]);
  });
});

describe('validate middleware in nested routers', () => {
  it('keeps params a parent router already validated', async () => {
    const child = express.Router({ mergeParams: true });
    child.get('/:keyId', validate({ params: z.object({ keyId: objectIdSchema }) }), (req, res) =>
      res.json(req.valid.params),
    );

    const nested = express();
    nested.use('/items/:itemId', validate({ params: z.object({ itemId: objectIdSchema }) }), child);
    nested.use(errorHandler);

    const res = await request(nested).get(`/items/${VALID_ID}/${VALID_ID}`).expect(200);
    expect(res.body).toEqual({ itemId: VALID_ID, keyId: VALID_ID });
  });
});
