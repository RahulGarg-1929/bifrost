import { describe, expect, it } from 'vitest';
import {
  ingestDeploymentSchema,
  isoDateTimeSchema,
  listDeploymentsQuerySchema,
  updateDeploymentSchema,
} from './deployment.js';

const valid = { externalId: 'gh-1-1', environment: 'production', status: 'success' };

describe('isoDateTimeSchema', () => {
  it('accepts UTC and offset times and turns them into Dates', () => {
    expect(isoDateTimeSchema.parse('2026-12-12T10:30:00Z')).toEqual(
      new Date('2026-12-12T10:30:00Z'),
    );
    expect(isoDateTimeSchema.parse('2026-12-12T16:00:00+05:30')).toEqual(
      new Date('2026-12-12T10:30:00Z'),
    );
  });

  it.each(['2026-12-12', '12/12/2026', 'yesterday', 1765535400000])('rejects %j', (value) => {
    expect(isoDateTimeSchema.safeParse(value).success).toBe(false);
  });
});

describe('ingestDeploymentSchema', () => {
  it('normalises the environment and commit SHA and defaults isHotfix', () => {
    expect(
      ingestDeploymentSchema.parse({ ...valid, environment: ' Production ', commitSha: 'ABC1234' }),
    ).toEqual({ ...valid, commitSha: 'abc1234', isHotfix: false });
  });

  it('allows a little clock skew but not a deployment in the future', () => {
    const inTwoMinutes = new Date(Date.now() + 2 * 60 * 1000).toISOString();
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    expect(ingestDeploymentSchema.safeParse({ ...valid, deployedAt: inTwoMinutes }).success).toBe(
      true,
    );
    expect(ingestDeploymentSchema.safeParse({ ...valid, deployedAt: tomorrow }).success).toBe(
      false,
    );
  });

  it('rejects a commit time after the deployment time', () => {
    const result = ingestDeploymentSchema.safeParse({
      ...valid,
      committedAt: '2026-12-10T12:00:00Z',
      deployedAt: '2026-12-10T11:00:00Z',
    });
    expect(result.error.issues).toEqual([expect.objectContaining({ path: ['committedAt'] })]);
  });

  it('rejects a commit time in the future when deployedAt is missing', () => {
    const result = ingestDeploymentSchema.safeParse({
      ...valid,
      committedAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    expect(result.success).toBe(false);
  });

  // Regression: a malformed date used to reach the cross-field check as a raw string,
  // which threw a TypeError and turned a 400 into a 500.
  it.each(['deployedAt', 'committedAt'])('reports a malformed %s as a normal issue', (field) => {
    const result = ingestDeploymentSchema.safeParse({ ...valid, [field]: '2026-12-10' });
    expect(result.error.issues.map((i) => i.path.join('.'))).toEqual([field]);
  });
});

describe('updateDeploymentSchema', () => {
  it('accepts only status and isHotfix', () => {
    expect(updateDeploymentSchema.parse({ status: 'rolled_back' })).toEqual({
      status: 'rolled_back',
    });
    expect(updateDeploymentSchema.safeParse({ commitSha: 'abc1234' }).success).toBe(false);
    expect(updateDeploymentSchema.safeParse({}).success).toBe(false);
  });
});

describe('listDeploymentsQuerySchema', () => {
  it('reports a malformed date without crashing', () => {
    const result = listDeploymentsQuerySchema.safeParse({
      from: 'soon',
      to: '2026-12-01T00:00:00Z',
    });
    expect(result.error.issues.map((i) => i.path.join('.'))).toEqual(['from']);
  });

  it('applies paging defaults', () => {
    expect(listDeploymentsQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
  });

  it('rejects a range that ends before it starts', () => {
    const result = listDeploymentsQuerySchema.safeParse({
      from: '2026-12-05T00:00:00Z',
      to: '2026-12-01T00:00:00Z',
    });
    expect(result.success).toBe(false);
  });
});
