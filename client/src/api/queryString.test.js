import { describe, expect, it } from 'vitest';
import { toQueryString } from './queryString.js';

describe('toQueryString', () => {
  it('leaves out empty filters', () => {
    expect(toQueryString({ page: 2, status: '', environment: 'production', from: undefined })).toBe(
      'page=2&environment=production',
    );
    expect(toQueryString({})).toBe('');
  });
});
