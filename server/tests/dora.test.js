import { describe, expect, it } from 'vitest';
import {
  computeDoraMetrics,
  dailySeries,
  DAY_MS,
  isFailedDeployment,
  median,
  recoverySeconds,
} from '../src/modules/metrics/dora.js';

const HOUR = 60 * 60;
const from = new Date('2026-11-01T00:00:00Z');
const to = new Date('2026-12-01T00:00:00Z'); // a 30-day window
const at = (iso) => new Date(iso);

let nextId = 0;
const deploy = (deployedAt, fields = {}) => ({
  _id: `d${++nextId}`,
  status: 'success',
  isHotfix: false,
  deployedAt: at(deployedAt),
  ...fields,
});

const noIncidents = new Map();
const compute = (deployments, incidentsByDeployment = noIncidents) =>
  computeDoraMetrics({ deployments, incidentsByDeployment, from, to });

describe('median', () => {
  it('handles odd and even counts and ignores input order', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('is null when there is nothing to measure', () => {
    expect(median([])).toBeNull();
  });

  it('is not pulled up by one very slow value, unlike an average', () => {
    expect(median([1, 2, 3, 1000])).toBe(2.5);
  });
});

describe('isFailedDeployment', () => {
  it('counts failed and rolled-back deployments, and any deployment blamed by an incident', () => {
    expect(isFailedDeployment({ status: 'success' }, [])).toBe(false);
    expect(isFailedDeployment({ status: 'failed' }, [])).toBe(true);
    expect(isFailedDeployment({ status: 'rolled_back' }, [])).toBe(true);
    expect(isFailedDeployment({ status: 'success' }, [{}])).toBe(true);
  });
});

describe('computeDoraMetrics', () => {
  it('reports no data as null, but zero deployments as a real zero', () => {
    expect(compute([])).toEqual({
      deploymentFrequency: { total: 0, perWeek: 0 },
      changeLeadTime: { medianSeconds: null, sampleSize: 0 },
      changeFailRate: { rate: null, failed: 0, total: 0 },
      failedDeploymentRecoveryTime: { medianSeconds: null, recovered: 0, unresolved: 0 },
      deploymentReworkRate: { rate: null, rework: 0, total: 0 },
    });
  });

  it('counts only deployments inside [from, to)', () => {
    const metrics = compute([
      deploy('2026-10-31T23:59:59Z'), // before
      deploy('2026-11-01T00:00:00Z'), // first instant: in
      deploy('2026-11-30T23:59:59Z'), // in
      deploy('2026-12-01T00:00:00Z'), // end is exclusive: out
    ]);
    expect(metrics.deploymentFrequency.total).toBe(2);
  });

  it('works out deployments per week', () => {
    const deployments = Array.from({ length: 30 }, (_, i) =>
      deploy(new Date(from.getTime() + i * DAY_MS).toISOString()),
    );
    expect(compute(deployments).deploymentFrequency).toEqual({ total: 30, perWeek: 7 });
  });

  it('measures lead time on successful deployments that know their commit time', () => {
    const metrics = compute([
      deploy('2026-11-02T10:00:00Z', { committedAt: at('2026-11-02T09:00:00Z') }), // 1h
      deploy('2026-11-03T10:00:00Z', { committedAt: at('2026-11-03T07:00:00Z') }), // 3h
      deploy('2026-11-04T10:00:00Z', { committedAt: at('2026-11-02T10:00:00Z') }), // 48h
      deploy('2026-11-05T10:00:00Z', {
        status: 'failed',
        committedAt: at('2026-11-01T00:00:00Z'),
      }), // not counted: never delivered
      deploy('2026-11-06T10:00:00Z'), // not counted: no commit time
    ]);
    expect(metrics.changeLeadTime).toEqual({ medianSeconds: 3 * HOUR, sampleSize: 3 });
  });

  it('includes deployments blamed by an incident in the change fail rate', () => {
    const blamed = deploy('2026-11-03T10:00:00Z');
    const metrics = compute(
      [
        deploy('2026-11-02T10:00:00Z'),
        blamed,
        deploy('2026-11-04T10:00:00Z', { status: 'rolled_back' }),
        deploy('2026-11-05T10:00:00Z'),
      ],
      new Map([[blamed._id, [{ startedAt: at('2026-11-03T10:05:00Z'), resolvedAt: null }]]]),
    );
    expect(metrics.changeFailRate).toEqual({ rate: 0.5, failed: 2, total: 4 });
  });

  it('measures rework as the share of hotfix deployments', () => {
    const metrics = compute([
      deploy('2026-11-02T10:00:00Z'),
      deploy('2026-11-02T11:00:00Z', { isHotfix: true }),
      deploy('2026-11-03T10:00:00Z'),
    ]);
    expect(metrics.deploymentReworkRate).toEqual({ rate: 0.3333, rework: 1, total: 3 });
  });
});

describe('recovery time', () => {
  it('uses the incident from its start to its resolution', () => {
    const bad = deploy('2026-11-03T10:00:00Z');
    const incidents = [
      { startedAt: at('2026-11-03T10:10:00Z'), resolvedAt: at('2026-11-03T10:40:00Z') },
    ];
    expect(recoverySeconds(bad, incidents, [], () => [])).toBe(30 * 60);
  });

  it('spans from the first incident starting to the last one resolved', () => {
    const bad = deploy('2026-11-03T10:00:00Z');
    const incidents = [
      { startedAt: at('2026-11-03T10:10:00Z'), resolvedAt: at('2026-11-03T10:20:00Z') },
      { startedAt: at('2026-11-03T10:15:00Z'), resolvedAt: at('2026-11-03T11:10:00Z') },
    ];
    expect(recoverySeconds(bad, incidents, [], () => [])).toBe(60 * 60);
  });

  it('is not known while an incident is still open', () => {
    const bad = deploy('2026-11-03T10:00:00Z');
    const incidents = [
      { startedAt: at('2026-11-03T10:10:00Z'), resolvedAt: at('2026-11-03T10:20:00Z') },
      { startedAt: at('2026-11-03T10:15:00Z'), resolvedAt: null },
    ];
    expect(recoverySeconds(bad, incidents, [], () => [])).toBeNull();
  });

  it('without incidents, runs until the next healthy deployment', () => {
    const bad = deploy('2026-11-03T10:00:00Z', { status: 'failed' });
    const alsoBad = deploy('2026-11-03T10:20:00Z', { status: 'rolled_back' });
    const fix = deploy('2026-11-03T11:00:00Z');
    const later = [bad, alsoBad, fix];
    expect(recoverySeconds(bad, [], later, () => [])).toBe(60 * 60);
  });

  it('feeds the median and counts failures that are not recovered yet', () => {
    const metrics = compute([
      deploy('2026-11-03T10:00:00Z', { status: 'failed' }),
      deploy('2026-11-03T12:00:00Z'), // fixes the first after 2h
      deploy('2026-11-10T10:00:00Z', { status: 'rolled_back' }),
      deploy('2026-11-10T10:30:00Z'), // fixes the second after 30m
      deploy('2026-11-20T10:00:00Z', { status: 'failed' }), // nothing after it yet
    ]);
    expect(metrics.failedDeploymentRecoveryTime).toEqual({
      medianSeconds: 75 * 60,
      recovered: 2,
      unresolved: 1,
    });
  });

  it('can find the fix after the window ends', () => {
    const metrics = compute([
      deploy('2026-11-30T23:00:00Z', { status: 'failed' }),
      deploy('2026-12-01T01:00:00Z'), // outside the window, but it is the fix
    ]);
    expect(metrics.failedDeploymentRecoveryTime.medianSeconds).toBe(2 * HOUR);
    expect(metrics.deploymentFrequency.total).toBe(1);
  });
});

describe('dailySeries', () => {
  it('has one entry per day, with deployments and failures counted on their day', () => {
    const series = dailySeries({
      deployments: [
        deploy('2026-11-01T08:00:00Z'),
        deploy('2026-11-01T09:00:00Z', { status: 'failed' }),
        deploy('2026-11-30T23:59:00Z'),
        deploy('2026-12-01T00:00:00Z'), // outside
      ],
      incidentsByDeployment: noIncidents,
      from,
      to,
    });

    expect(series).toHaveLength(30);
    expect(series[0]).toEqual({ date: '2026-11-01', deployments: 2, failed: 1 });
    expect(series[29]).toEqual({ date: '2026-11-30', deployments: 1, failed: 0 });
    expect(series.reduce((sum, day) => sum + day.deployments, 0)).toBe(3);
  });
});
