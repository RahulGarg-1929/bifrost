import { describe, expect, it } from 'vitest';
import { classifyMetric, doraProfile, levelPosition, nextLevelGap } from './doraLevels.js';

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
    [0.23, 'medium'], // exactly monthly as the API reports it: 1 in 30 days, to 2 decimals
    [0.22, 'low'],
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

describe('levelPosition', () => {
  it('puts each cut-off on the border between two quarters of the ruler', () => {
    expect(levelPosition('deploymentFrequency', { perWeek: 7 })).toBeCloseTo(0.75);
    expect(levelPosition('deploymentFrequency', { perWeek: 1 })).toBeCloseTo(0.5);
    expect(levelPosition('deploymentFrequency', { perWeek: 7 / 30 })).toBeCloseTo(0.25);
    expect(levelPosition('changeLeadTime', { medianSeconds: DAY })).toBeCloseTo(0.75);
    expect(levelPosition('changeFailRate', { rate: 0.2 })).toBeCloseTo(0.25);
    expect(levelPosition('failedDeploymentRecoveryTime', { medianSeconds: HOUR })).toBeCloseTo(
      0.75,
    );
  });

  it('places times on a log scale and rates on a straight one', () => {
    // Halfway between a week and a day, on a log scale, is about 2.6 days, not 4.
    const midLead = Math.sqrt(DAY * 7 * DAY);
    expect(levelPosition('changeLeadTime', { medianSeconds: midLead })).toBeCloseTo(0.625);
    // 7.5% is halfway between 5% and 10%.
    expect(levelPosition('changeFailRate', { rate: 0.075 })).toBeCloseTo(0.625);
  });

  it('always lands inside the level classifyMetric gives', () => {
    const quarters = { low: 0, medium: 1, high: 2, elite: 3 };
    for (const perWeek of [0, 0.1, 0.3, 0.9, 1, 3, 6.99, 7, 12, 100]) {
      const metric = { perWeek };
      const quarter = quarters[classifyMetric('deploymentFrequency', metric)];
      const position = levelPosition('deploymentFrequency', metric);
      expect(position).toBeGreaterThanOrEqual(quarter / 4);
      expect(position).toBeLessThanOrEqual((quarter + 1) / 4);
    }
  });

  it('pins values far past either end to the ends, and gives null without data', () => {
    expect(levelPosition('deploymentFrequency', { perWeek: 0 })).toBe(0);
    expect(levelPosition('deploymentFrequency', { perWeek: 500 })).toBe(1);
    expect(levelPosition('changeFailRate', { rate: 0 })).toBe(1);
    expect(levelPosition('changeFailRate', { rate: 0.9 })).toBe(0);
    expect(levelPosition('changeLeadTime', { medianSeconds: null })).toBeNull();
    expect(levelPosition('changeLeadTime', undefined)).toBeNull();
  });
});

describe('nextLevelGap', () => {
  it('counts the failed deployments to avoid for the next level', () => {
    // 7 of 67 is 10.4%: Medium. High allows 10%, which is 6 of 67.
    expect(nextLevelGap('changeFailRate', { rate: 7 / 67, failed: 7, total: 67 }, 30)).toEqual({
      level: 'high',
      kind: 'fewerFailures',
      count: 1,
      total: 67,
      limit: 0.1,
    });
    // 8 of 70 is 11.4%; 10% of 70 is exactly 7 allowed, despite floating point.
    expect(nextLevelGap('changeFailRate', { rate: 8 / 70, failed: 8, total: 70 }, 30).count).toBe(
      1,
    );
  });

  it('counts the extra deployments needed in the window', () => {
    // 3 in 30 days is 0.7 a week: Medium. High needs one a week: 5 in 30 days, so 2 more.
    expect(nextLevelGap('deploymentFrequency', { perWeek: 0.7, total: 3 }, 30)).toEqual({
      level: 'high',
      kind: 'moreDeployments',
      count: 2,
      perWeek: 1,
    });
  });

  it('gives the median to beat for lead time and recovery', () => {
    expect(nextLevelGap('changeLeadTime', { medianSeconds: 2 * DAY }, 30)).toEqual({
      level: 'elite',
      kind: 'fasterMedian',
      targetSeconds: DAY,
      currentSeconds: 2 * DAY,
    });
    expect(
      nextLevelGap('failedDeploymentRecoveryTime', { medianSeconds: 2 * HOUR }, 30),
    ).toMatchObject({ level: 'elite', targetSeconds: HOUR });
  });

  it('is null for an elite metric or one without data', () => {
    expect(nextLevelGap('changeFailRate', { rate: 0.02, failed: 1, total: 50 }, 30)).toBeNull();
    expect(nextLevelGap('changeLeadTime', { medianSeconds: null }, 30)).toBeNull();
  });
});

describe('one deployment in 30 days (regression)', () => {
  // The API rounds perWeek to 2 decimals, so once a month arrived as 0.23, just under 7 / 30.
  // It was rated Low while the hint said "0 more deployments would make it Medium".
  const metric = { perWeek: 0.23, total: 1 };

  it('is Medium, drawn in Medium, with no next-level gap that asks for 0 more', () => {
    expect(classifyMetric('deploymentFrequency', metric)).toBe('medium');
    expect(levelPosition('deploymentFrequency', metric)).toBeGreaterThanOrEqual(0.25);
    expect(nextLevelGap('deploymentFrequency', metric, 30)).toMatchObject({
      level: 'high',
      count: 4,
    });
  });
});
