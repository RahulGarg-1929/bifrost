import { describe, expect, it } from 'vitest';
import { objectIdSchema, paginationQuerySchema } from './common.js';

describe('objectIdSchema', () => {
  it('accepts a 24-character hex id', () => {
    expect(objectIdSchema.safeParse('64b7f0c2a1b2c3d4e5f60718').success).toBe(true);
  });

  it.each(['123', 'not-an-id', '64b7f0c2a1b2c3d4e5f6071z', ''])('rejects %j', (value) => {
    expect(objectIdSchema.safeParse(value).success).toBe(false);
  });
});

describe('paginationQuerySchema', () => {
  it('applies defaults when the query is empty', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('coerces numeric strings from the query string', () => {
    expect(paginationQuerySchema.parse({ page: '3', limit: '50' })).toEqual({ page: 3, limit: 50 });
  });

  it('rejects a limit above 100 so one request cannot pull the whole collection', () => {
    expect(paginationQuerySchema.safeParse({ limit: '1000' }).success).toBe(false);
  });
});
