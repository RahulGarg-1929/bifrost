// "Why" behind the numbers: a few plain rules over one window's deployments and incidents,
// each producing a finding only when the evidence is strong enough to be worth reading.
// Pure functions, like dora.js: plain data in, findings out, no database.
//
// Rules, not a language model, on purpose: every number in a finding must be exact and
// reproducible, and each rule is short enough to read, test and argue with.
//
// A finding is { id, tone, title, detail }. tone is "risk" (worth acting on) or "good".

import { DAY_MS, isFailedDeployment, recoverySeconds } from './dora.js';

// Below these counts a pattern is as likely to be luck as signal, so the rule stays quiet.
const MIN_GROUP = 5; // deployments on each side of a comparison
const MIN_FAILURES = 4; // failures in the group a finding blames
const MIN_RATIO = 2; // how many times worse that group must be
const STALE_HOURS = 24; // a change that waited longer than this before shipping
const STREAK_DAYS = 7; // a run without failures worth pointing out
const OUTLIER_SHARE = 0.4; // one recovery taking this share of all recovery time

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const percent = (share) => `${Math.round(share * 100)}%`;
const plural = (count, noun) => `${count} ${count === 1 ? noun : `${noun}s`}`;
const times = (ratio) => (ratio >= 10 ? 'over ten times' : `${Math.round(ratio)} times`);

function failureShare(deployments, isFailed) {
  const failed = deployments.filter(isFailed).length;
  return { failed, total: deployments.length, rate: failed / deployments.length };
}

/** The weekday (UTC) whose deployments fail most often, when it clearly stands out. */
export function weekdayFailures(deployments, isFailed) {
  let worst = null;
  for (let day = 0; day < 7; day += 1) {
    const onDay = deployments.filter((d) => d.deployedAt.getUTCDay() === day);
    const rest = deployments.filter((d) => d.deployedAt.getUTCDay() !== day);
    if (onDay.length < MIN_GROUP || rest.length < MIN_GROUP) continue;
    const share = failureShare(onDay, isFailed);
    const others = failureShare(rest, isFailed);
    if (share.failed < MIN_FAILURES || share.rate < MIN_RATIO * others.rate) continue;
    if (!worst || share.rate > worst.share.rate) worst = { day, share, others };
  }
  if (!worst) return null;

  const { day, share, others } = worst;
  return {
    id: 'weekday-failures',
    tone: 'risk',
    title: `${WEEKDAYS[day]} deployments fail more often`,
    detail:
      `${share.failed} of ${share.total} ${WEEKDAYS[day]} deployments failed ` +
      `(${percent(share.rate)}), against ${percent(others.rate)} on other days. Days are in UTC.`,
  };
}

/** Changes that waited over a day before shipping, when they fail much more often. */
export function staleChangeFailures(deployments, isFailed) {
  const timed = deployments.filter((d) => d.committedAt);
  const waitedHours = (d) => (d.deployedAt - d.committedAt) / 3_600_000;
  const stale = timed.filter((d) => waitedHours(d) > STALE_HOURS);
  const fresh = timed.filter((d) => waitedHours(d) <= STALE_HOURS);
  if (stale.length < MIN_GROUP || fresh.length < MIN_GROUP) return null;

  const slow = failureShare(stale, isFailed);
  const fast = failureShare(fresh, isFailed);
  if (slow.failed < MIN_FAILURES) return null;
  // With no fresh failures any stale failures stand out; otherwise compare the rates.
  const ratio = fast.rate === 0 ? Infinity : slow.rate / fast.rate;
  if (ratio < MIN_RATIO) return null;

  return {
    id: 'stale-changes',
    tone: 'risk',
    title:
      fast.rate === 0
        ? 'Only changes that waited over a day failed'
        : `Changes that waited over a day failed ${times(ratio)} as often`,
    detail:
      `${slow.failed} of ${slow.total} (${percent(slow.rate)}) against ${fast.failed} of ` +
      `${fast.total} (${percent(fast.rate)}) for changes shipped within a day. ` +
      'Smaller, fresher changes are easier to get right.',
  };
}

/** One failure whose recovery took a large share of all the time spent recovering. */
export function recoveryOutlier(recoveries) {
  if (recoveries.length < 2) return null;
  const total = recoveries.reduce((sum, r) => sum + r.seconds, 0);
  const longest = recoveries.reduce((a, b) => (b.seconds > a.seconds ? b : a));
  const share = longest.seconds / total;
  if (!total || share < OUTLIER_SHARE) return null;

  const what = longest.incidentTitle ? `"${longest.incidentTitle}"` : 'One failed deployment';
  return {
    id: 'recovery-outlier',
    tone: 'risk',
    title: `One recovery took ${percent(share)} of all recovery time`,
    detail:
      `${what} took ${formatHours(longest.seconds)} to recover, out of ` +
      `${formatHours(total)} across ${plural(recoveries.length, 'recovery')}. ` +
      'The median hides it; a review of that one is likely worth more than the rest.',
  };
}

/** Days and deployments since the last failure, when the run is long enough to notice. */
export function failureFreeStreak(deployments, isFailed, to, now) {
  const end = Math.min(to.getTime(), now.getTime());
  const lastFailure = deployments.filter(isFailed).at(-1);
  const since = lastFailure ? lastFailure.deployedAt.getTime() : null;
  if (since === null) return null; // a clean window is already plain from the fail rate
  const days = Math.floor((end - since) / DAY_MS);
  const after = deployments.filter((d) => d.deployedAt.getTime() > since).length;
  if (days < STREAK_DAYS || after < MIN_GROUP) return null;

  return {
    id: 'failure-free-streak',
    tone: 'good',
    title: `${days} days without a failed deployment`,
    detail: `${plural(after, 'deployment')} in a row have gone out cleanly since the last failure.`,
  };
}

function formatHours(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
}

/**
 * Findings for the window [from, to), risks first. Takes the same input as
 * computeDoraMetrics: one environment's deployments (oldest first, possibly including some
 * after `to`) and their incidents keyed by deployment id.
 */
export function findInsights({ deployments, incidentsByDeployment, from, to, now = new Date() }) {
  const incidentsOf = (deployment) => incidentsByDeployment.get(String(deployment._id)) ?? [];
  const isFailed = (deployment) => isFailedDeployment(deployment, incidentsOf(deployment));
  const inWindow = deployments.filter((d) => d.deployedAt >= from && d.deployedAt < to);
  if (inWindow.length === 0) return [];

  const recoveries = inWindow
    .filter(isFailed)
    .map((d) => ({
      seconds: recoverySeconds(d, incidentsOf(d), deployments, incidentsOf),
      incidentTitle: incidentsOf(d)[0]?.title ?? null,
    }))
    .filter((r) => r.seconds !== null);

  const findings = [
    weekdayFailures(inWindow, isFailed),
    staleChangeFailures(inWindow, isFailed),
    recoveryOutlier(recoveries),
    failureFreeStreak(inWindow, isFailed, to, now),
  ].filter(Boolean);

  return findings.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'risk' ? -1 : 1));
}
