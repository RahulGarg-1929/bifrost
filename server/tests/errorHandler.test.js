import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../src/lib/AppError.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

// A throwaway model with one required field and one unique field.
const Gadget = mongoose.model(
  'Gadget',
  new mongoose.Schema({
    name: { type: String, required: true },
    serial: { type: String, unique: true },
  }),
);

// A tiny app whose only route runs `handler`, followed by the real error handler.
function appWith(handler) {
  const app = express();
  app.get('/test', handler);
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('uses the status, code and details of an AppError', async () => {
    const app = appWith(() => {
      throw AppError.conflict('Project slug is taken', [{ path: 'slug', message: 'Taken' }]);
    });

    const res = await request(app).get('/test').expect(409);

    expect(res.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: 'Project slug is taken',
        details: [{ path: 'slug', message: 'Taken' }],
      },
    });
  });

  it('catches rejected promises from async handlers (Express 5 behaviour)', async () => {
    const app = appWith(async () => {
      await Promise.resolve();
      throw AppError.notFound('Project not found');
    });

    const res = await request(app).get('/test').expect(404);

    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('maps a ZodError to 400 with field details', async () => {
    const app = appWith(() => {
      z.object({ email: z.email() }).parse({ email: 'nope' });
    });

    const res = await request(app).get('/test').expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ path: 'email', message: expect.any(String) }]);
  });

  it('maps a Mongoose validation error to 400', async () => {
    const app = appWith(async () => {
      await Gadget.create({});
    });

    const res = await request(app).get('/test').expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ path: 'name', message: expect.any(String) }]);
  });

  it('maps a Mongoose cast error (bad ObjectId) to 400 instead of 500', async () => {
    const app = appWith(async () => {
      await Gadget.findById('not-an-object-id');
    });

    const res = await request(app).get('/test').expect(400);

    expect(res.body.error.message).toBe('Invalid value for _id');
  });

  it('maps a duplicate key error to 409 and names the field', async () => {
    await Gadget.init(); // make sure the unique index exists before inserting
    await Gadget.create({ name: 'first', serial: 'SN-1' });
    const app = appWith(async () => {
      await Gadget.create({ name: 'second', serial: 'SN-1' });
    });

    const res = await request(app).get('/test').expect(409);

    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.details).toEqual([{ path: 'serial', message: 'Already exists' }]);
  });

  it('hides the details of unexpected errors behind a generic 500', async () => {
    const app = appWith(() => {
      throw new Error('connection string mongodb://admin:hunter2@db leaked');
    });

    const res = await request(app).get('/test').expect(500);

    expect(res.body.error).toEqual({
      code: 'INTERNAL',
      message: 'Something went wrong. Please try again.',
    });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });

  it('leaves a response that has already started to Express', async () => {
    const app = express();
    app.get('/test', (req, res) => {
      res.write('partial');
      throw new Error('after the headers');
    });
    app.use(errorHandler);
    app.use((err, req, res, _next) => {
      res.end(` then ${err.message}`);
    });

    const res = await request(app).get('/test');
    expect(res.status).toBe(200);
    expect(res.text).toBe('partial then after the headers');
  });
});
