import { describe, expect, it } from 'vitest';
import { createIncidentSchema, updateIncidentSchema } from './incident.js';

const valid = { title: 'Checkout down', severity: 'sev1', environment: 'production' };

describe('createIncidentSchema', () => {
  it('accepts the minimum fields', () => {
    expect(createIncidentSchema.parse(valid)).toEqual(valid);
  });

  it('does not accept a status, because status comes from resolvedAt', () => {
    expect(createIncidentSchema.safeParse({ ...valid, status: 'resolved' }).success).toBe(false);
  });

  it('rejects an unknown severity', () => {
    expect(createIncidentSchema.safeParse({ ...valid, severity: 'critical' }).success).toBe(false);
  });
});

describe('updateIncidentSchema', () => {
  it('lets resolvedAt and the deployment link be cleared with null', () => {
    expect(updateIncidentSchema.parse({ resolvedAt: null, causedByDeploymentId: null })).toEqual({
      resolvedAt: null,
      causedByDeploymentId: null,
    });
  });

  it('rejects an empty update', () => {
    expect(updateIncidentSchema.safeParse({}).success).toBe(false);
  });
});
