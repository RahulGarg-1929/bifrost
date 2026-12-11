import { describe, expect, it } from 'vitest';
import { ApiError } from './client.js';
import { shouldRetry } from './queryClient.js';

const apiError = (status) => new ApiError({ status, code: 'X', message: 'x' });

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409, 422])(
    'never retries a %i, because repeating it cannot help',
    (status) => {
      expect(shouldRetry(0, apiError(status))).toBe(false);
    },
  );

  it('retries server errors and network failures, at most twice', () => {
    expect(shouldRetry(0, apiError(503))).toBe(true);
    expect(shouldRetry(1, apiError(0))).toBe(true);
    expect(shouldRetry(2, apiError(503))).toBe(false);
  });
});
