import { describe, expect, it } from 'vitest';
import { ApiError } from './client.js';
import { fieldErrors, isUnauthenticated, listFieldError, validationErrors } from './errors.js';

describe('fieldErrors', () => {
  it('keys the first message for each field by its path', () => {
    const error = new ApiError({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      details: [
        { location: 'body', path: 'email', message: 'Enter a valid email address' },
        { location: 'body', path: 'password', message: 'Password must be at least 8 characters' },
        { location: 'body', path: 'email', message: 'A second email problem' },
      ],
    });

    expect(fieldErrors(error)).toEqual({
      email: 'Enter a valid email address',
      password: 'Password must be at least 8 characters',
    });
  });

  it('returns an empty object when there are no field details', () => {
    expect(fieldErrors(new ApiError({ status: 500, message: 'Oops' }))).toEqual({});
    expect(fieldErrors(null)).toEqual({});
  });
});

describe('isUnauthenticated', () => {
  it('is true only for 401 responses', () => {
    expect(isUnauthenticated(new ApiError({ status: 401, message: 'Sign in' }))).toBe(true);
    expect(isUnauthenticated(new ApiError({ status: 403, message: 'No' }))).toBe(false);
    expect(isUnauthenticated(undefined)).toBe(false);
  });
});

describe('validationErrors and listFieldError', () => {
  it('turns Zod issues into the same { field: message } shape', async () => {
    const { createProjectSchema } = await import('@bifrost/shared');
    const result = createProjectSchema.safeParse({ name: '', environments: ['a', 'a'] });

    const errors = validationErrors(result.error);
    expect(errors.name).toBe('Name is required');
    expect(listFieldError(errors, 'environments')).toBe('Environment names must be unique');
  });

  it('finds an error reported on one item of a list', () => {
    const errors = { 'environments.1': 'Use lowercase letters, numbers and single hyphens' };
    expect(listFieldError(errors, 'environments')).toBe(errors['environments.1']);
    expect(listFieldError({}, 'environments')).toBeUndefined();
  });
});
