import { describe, expect, it } from 'vitest';
import { classifyMetric, doraProfile } from './doraLevels.js';

const HOUR = 3600;
const DAY = 24 * HOUR;

// A metrics API response where every rated metric is elite, to override one at a time.
const eliteMetrics = () => ({
  deploymentFrequency: { perWeek: 14, total: 60 },
  changeLeadTime: { medianSeconds: 2 * HOUR, sampleSize: 58 },
  changeFailRate: { rate: 0.03, failed: 2, total: 60 },
  failedDeploymentRecoveryTime: { medianSeconds: 20 * 60, recovered: 2, unresolved: 0 },
  deploymentReworkRate: { rate: 0.05, rework: 3, total: 60 },
});

describe('classifyMetric', () => {
  it.each([
    [10, 'elite'],
    [7, 'elite'], // exactly daily
    [6.9, 'high'],
    [1, 'high'], // exactly weekly
    [0.5, 'medium'],
    [7 / 30, 'medium'], // exactly monthly
    [0.2, 'low'],
    [0, 'low'], // nothing deployed is a real (bad) number, not missing data
  ])('rates %d deployments a week as %s', (perWeek, level) => {
    expect(classifyMetric('deploymentFrequency', { perWeek })).toBe(level);
  });

  it.each([
    [HOUR, 'elite'],
    [DAY, 'high'], // the cut-off itself belongs to the slower level: "under a day"
    [7 * DAY - 1, 'high'],
    [7 * DAY, 'medium'],
    [30 * DAY, 'low'],
  ])('rates a lead time of %d seconds as %s', (medianSeconds, level) => {
    expect(classifyMetric('changeLeadTime', { medianSeconds })).toBe(level);
  });

  it.each([
    [0, 'elite'],
    [0.05, 'elite'], // rates are inclusive: "5% or less"
    [0.0501, 'high'],
    [0.1, 'high'],
    [0.15, 'medium'],
    [0.2, 'medium'],
    [0.4, 'low'],
  ])('rates a change fail rate of %d as %s', (rate, level) => {
    expect(classifyMetric('changeFailRate', { rate })).toBe(level);
  });

  it.each([
    [59 * 60, 'elite'],
    [HOUR, 'high'],
    [DAY, 'medium'],
    [7 * DAY, 'low'],
  ])('rates a recovery time of %d seconds as %s', (medianSeconds, level) => {
    expect(classifyMetric('failedDeploymentRecoveryTime', { medianSeconds })).toBe(level);
  });

  it.each([null, undefined, Number.NaN])('gives no level when the value is %s', (value) => {
    expect(classifyMetric('changeLeadTime', { medianSeconds: value })).toBeNull();
    expect(classifyMetric('changeFailRate', { rate: value })).toBeNull();
  });

  it('gives no level when the metric is missing altogether', () => {
    expect(classifyMetric('changeLeadTime', undefined)).toBeNull();
  });
});

describe('doraProfile', () => {
  it('is elite overall, with no next step, when every metric is elite', () => {
    const profile = doraProfile(eliteMetrics());
    expect(profile.overall).toBe('elite');
    expect(profile.next).toBeNull();
    expect(profile.levels).toEqual({
      deploymentFrequency: 'elite',
      changeLeadTime: 'elite',
      changeFailRate: 'elite',
      failedDeploymentRecoveryTime: 'elite',
    });
  });

  it('takes its overall level from the weakest metric and names it as the constraint', () => {
    const profile = doraProfile({
      ...eliteMetrics(),
      changeFailRate: { rate: 0.105, failed: 7, total: 67 },
      failedDeploymentRecoveryTime: { medianSeconds: 2 * HOUR, recovered: 7, unresolved: 0 },
    });
    expect(profile.levels.changeFailRate).toBe('medium');
    expect(profile.levels.failedDeploymentRecoveryTime).toBe('high');
    expect(profile.overall).toBe('medium');
    expect(profile.constraint).toBe('changeFailRate');
    expect(profile.next).toEqual({
      level: 'high',
      goal: 'keep failed deployments to 10% or less',
    });
  });

  it('breaks a tie in favour of the metric listed first', () => {
    const profile = doraProfile({
      ...eliteMetrics(),
      changeLeadTime: { medianSeconds: 2 * DAY, sampleSize: 10 },
      failedDeploymentRecoveryTime: { medianSeconds: 3 * HOUR, recovered: 1, unresolved: 0 },
    });
    expect(profile.overall).toBe('high');
    expect(profile.constraint).toBe('changeLeadTime');
  });

  it('leaves out metrics with no data instead of counting them as low', () => {
    const profile = doraProfile({
      ...eliteMetrics(),
      failedDeploymentRecoveryTime: { medianSeconds: null, recovered: 0, unresolved: 0 },
    });
    expect(profile.levels.failedDeploymentRecoveryTime).toBeNull();
    expect(profile.overall).toBe('elite');
  });

  it('has no overall level when nothing can be rated', () => {
    expect(doraProfile({})).toEqual({
      levels: {
        deploymentFrequency: null,
        changeLeadTime: null,
        changeFailRate: null,
        failedDeploymentRecoveryTime: null,
      },
      overall: null,
      constraint: null,
      next: null,
    });
  });
});
