import { describe, expect, it } from 'vitest';
import { createProjectSchema, slugSchema, updateProjectSchema } from './project.js';

describe('slugSchema', () => {
  it.each(['checkout-api', 'web2', 'a1'])('accepts %j', (value) => {
    expect(slugSchema.safeParse(value).success).toBe(true);
  });

  it.each(['a', '-leading', 'trailing-', 'double--hyphen', 'has space', 'under_score'])(
    'rejects %j',
    (value) => {
      expect(slugSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('createProjectSchema', () => {
  it('defaults environments to staging and production', () => {
    expect(createProjectSchema.parse({ name: 'Web' }).environments).toEqual([
      'staging',
      'production',
    ]);
  });

  it('does not share the default array between parses', () => {
    const first = createProjectSchema.parse({ name: 'A' });
    const second = createProjectSchema.parse({ name: 'B' });
    expect(first.environments).not.toBe(second.environments);
  });

  it('rejects duplicate environments after normalising case', () => {
    const result = createProjectSchema.safeParse({ name: 'Web', environments: ['prod', 'PROD'] });
    expect(result.success).toBe(false);
  });

  it('accepts only http(s) repo URLs', () => {
    const parse = (repoUrl) => createProjectSchema.safeParse({ name: 'Web', repoUrl }).success;
    expect(parse('https://github.com/acme/web')).toBe(true);
    expect(parse('javascript:alert(1)')).toBe(false);
    expect(parse('ftp://example.com/repo')).toBe(false);
  });
});

describe('updateProjectSchema', () => {
  it('does not fill in defaults for fields that were not sent', () => {
    expect(updateProjectSchema.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });

  it('allows null to clear optional fields', () => {
    expect(updateProjectSchema.parse({ repoUrl: null })).toEqual({ repoUrl: null });
  });

  it('rejects an empty update', () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
  });
});
