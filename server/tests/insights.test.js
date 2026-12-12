import { describe, expect, it } from 'vitest';
import { findInsights } from '../src/modules/metrics/insights.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const from = new Date('2026-11-01T00:00:00Z'); // a Sunday
const to = new Date('2026-12-01T00:00:00Z'); // a 30-day window
const now = to;

let nextId = 0;
// A deployment `day` days into the window at 10:00 UTC, with a commit `waitedHours` before.
const deploy = (day, { failed = false, waitedHours = 2 } = {}) => {
  const deployedAt = new Date(from.getTime() + day * DAY_MS + 10 * HOUR_MS);
  return {
    _id: `d${++nextId}`,
    status: failed ? 'failed' : 'success',
    isHotfix: false,
    deployedAt,
    committedAt: new Date(deployedAt.getTime() - waitedHours * HOUR_MS),
  };
};

const insights = (deployments, incidentsByDeployment = new Map()) =>
  findInsights({ deployments, incidentsByDeployment, from, to, now });
const ids = (findings) => findings.map((f) => f.id);

// Day offsets in the window that fall on each weekday (from is a Sunday).
const daysOn = (weekday) => [0, 1, 2, 3, 4].map((week) => week * 7 + weekday).filter((d) => d < 30);

describe('findInsights', () => {
  it('finds nothing in a quiet, healthy window', () => {
    const deployments = Array.from({ length: 20 }, (_, i) => deploy(i));
    expect(insights(deployments)).toEqual([]);
    expect(insights([])).toEqual([]);
  });

  it('points at a weekday whose deployments fail far more often', () => {
    // Four Fridays that all failed, plus a fifth that went fine: 4 of 5.
    const fridays = daysOn(5).map((day) => deploy(day, { failed: true }));
    const extraFriday = deploy(daysOn(5)[0]);
    const others = [1, 2, 3, 4, 8, 9, 10, 11, 15, 16, 17, 18].map((day, i) =>
      deploy(day, { failed: i === 0 }),
    );
    const deployments = [...fridays, extraFriday, ...others].sort(
      (a, b) => a.deployedAt - b.deployedAt,
    );

    const [finding] = insights(deployments);
    expect(finding).toMatchObject({
      id: 'weekday-failures',
      tone: 'risk',
      title: 'Friday deployments fail more often',
    });
    expect(finding.detail).toBe(
      '4 of 5 Friday deployments failed (80%), against 8% on other days. Days are in UTC.',
    );
  });

  it('stays quiet about a weekday with too few deployments to tell', () => {
    // Three failures, but only three Friday deployments in all: could be luck.
    const deployments = [
      ...daysOn(5)
        .slice(0, 3)
        .map((day) => deploy(day, { failed: true })),
      ...[1, 2, 3, 4, 8, 9, 10, 11].map((day) => deploy(day)),
    ].sort((a, b) => a.deployedAt - b.deployedAt);
    expect(ids(insights(deployments))).not.toContain('weekday-failures');
  });

  it('compares changes that waited over a day with fresh ones', () => {
    const stale = [1, 3, 5, 7, 9, 11].map((day, i) =>
      deploy(day, { waitedHours: 30, failed: i < 4 }),
    );
    const fresh = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20].map((day, i) =>
      deploy(day, { failed: i === 0 }),
    );
    const deployments = [...stale, ...fresh].sort((a, b) => a.deployedAt - b.deployedAt);

    const finding = insights(deployments).find((f) => f.id === 'stale-changes');
    expect(finding.title).toBe('Changes that waited over a day failed 7 times as often');
    expect(finding.detail).toMatch(/^4 of 6 \(67%\) against 1 of 10 \(10%\)/);
  });

  it('names the one recovery that took most of the recovery time', () => {
    const slow = deploy(3, { failed: true });
    const quick = deploy(10, { failed: true });
    const deployments = [slow, deploy(4), deploy(6), quick, deploy(12), deploy(14)];
    const incident = (deployment, startHours, hours, title) => ({
      startedAt: new Date(deployment.deployedAt.getTime() + startHours * HOUR_MS),
      resolvedAt: new Date(deployment.deployedAt.getTime() + (startHours + hours) * HOUR_MS),
      title,
    });
    const incidents = new Map([
      [slow._id, [incident(slow, 0.5, 4, 'Payment provider timeouts')]],
      [quick._id, [incident(quick, 0.5, 0.5, 'Cart totals wrong')]],
    ]);

    const finding = insights(deployments, incidents).find((f) => f.id === 'recovery-outlier');
    expect(finding.title).toBe('One recovery took 89% of all recovery time');
    expect(finding.detail).toMatch(
      /^"Payment provider timeouts" took 4h to recover, out of 4h 30m/,
    );
  });

  it('celebrates a long run without failures, after the risks', () => {
    const deployments = [
      deploy(2, { failed: true }),
      ...[5, 8, 11, 14, 17, 20].map((d) => deploy(d)),
    ];
    const findings = insights(deployments);
    const streak = findings.find((f) => f.id === 'failure-free-streak');
    // The last failure was on day 2 at 10:00; the window ends at day 30.
    expect(streak).toMatchObject({ tone: 'good', title: '27 days without a failed deployment' });
    expect(streak.detail).toBe(
      '6 deployments in a row have gone out cleanly since the last failure.',
    );
    expect(findings.at(-1).tone).toBe('good');
  });

  it('counts a deployment blamed by an incident as failed', () => {
    const blamed = deploy(1);
    const deployments = [blamed, ...[9, 12, 15, 18, 21].map((d) => deploy(d))];
    const incidents = new Map([
      [blamed._id, [{ startedAt: blamed.deployedAt, resolvedAt: blamed.deployedAt, title: 'x' }]],
    ]);
    expect(ids(insights(deployments, incidents))).toContain('failure-free-streak');
    expect(ids(insights(deployments))).not.toContain('failure-free-streak');
  });

  it('says plainly when only the changes that waited failed', () => {
    const stale = [1, 3, 5, 7, 9].map((day, i) => deploy(day, { waitedHours: 30, failed: i < 4 }));
    const fresh = [2, 4, 6, 8, 10, 12].map((day) => deploy(day));
    const deployments = [...stale, ...fresh].sort((a, b) => a.deployedAt - b.deployedAt);

    const finding = insights(deployments).find((f) => f.id === 'stale-changes');
    expect(finding.title).toBe('Only changes that waited over a day failed');
    expect(finding.detail).toMatch(/^4 of 5 \(80%\) against 0 of 6 \(0%\)/);
  });

  it('ignores deployments without a commit time when comparing waits', () => {
    const stale = [1, 3, 5, 7, 9].map((day) => deploy(day, { waitedHours: 30, failed: true }));
    const unknown = [2, 4, 6, 8, 10, 12].map((day) => ({ ...deploy(day), committedAt: null }));
    const deployments = [...stale, ...unknown].sort((a, b) => a.deployedAt - b.deployedAt);

    // Without five timed fresh deployments there is nothing to compare against.
    expect(ids(insights(deployments))).not.toContain('stale-changes');
  });

  it('writes recoveries under an hour in minutes', () => {
    const slow = deploy(3, { failed: true });
    const quick = deploy(10, { failed: true });
    const deployments = [slow, deploy(4), deploy(6), quick, deploy(12), deploy(14)];
    const incident = (deployment, minutes, title) => ({
      startedAt: deployment.deployedAt,
      resolvedAt: new Date(deployment.deployedAt.getTime() + minutes * 60_000),
      title,
    });
    const incidents = new Map([
      [slow._id, [incident(slow, 50, 'Search index rebuild')]],
      [quick._id, [incident(quick, 5, 'Typo in banner')]],
    ]);

    const finding = insights(deployments, incidents).find((f) => f.id === 'recovery-outlier');
    expect(finding.detail).toMatch(/^"Search index rebuild" took 50m to recover, out of 55m/);
  });
});
