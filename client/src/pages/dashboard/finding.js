import { DORA_LEVEL_LABELS, DORA_LEVELS } from '@bifrost/shared';
import { formatDuration } from '../../lib/format.js';

// The dashboard's headline: one sentence that says what the numbers mean, so the page leads
// with the finding instead of asking the reader to work it out from five cards. It names the
// project's strength (if it has one) and then its constraint, the weakest rated metric,
// which is what sets the overall level.

const rank = (level) => DORA_LEVELS.indexOf(level); // 0 is elite, 3 is low

/** "1 in 6 deployments fails", "a typical change takes 3 days to ship", ... */
function weakness(key, metric) {
  switch (key) {
    case 'changeFailRate': {
      if (!metric.rate) return 'no deployment failed';
      const oneIn = Math.round(1 / metric.rate);
      return oneIn <= 1 ? 'most deployments fail' : `1 in ${oneIn} deployments fails`;
    }
    case 'changeLeadTime':
      return `a typical change takes ${formatDuration(metric.medianSeconds)} to ship`;
    case 'failedDeploymentRecoveryTime':
      return `recovering from a failure takes ${formatDuration(metric.medianSeconds)}`;
    case 'deploymentFrequency': {
      const perWeek = metric.perWeek;
      if (perWeek >= 1) return `it ships ${Math.round(perWeek)} times a week`;
      // perWeek comes rounded to two decimals: once a month (7 / 30) arrives as 0.23.
      const perMonth = Math.round((perWeek * 30) / 7);
      if (perMonth === 1) return 'it ships about once a month';
      return perMonth > 1
        ? `it ships about ${perMonth} times a month`
        : 'it ships less than once a month';
    }
    default:
      return null;
  }
}

/** What the project does best, or null when nothing is better than its constraint. */
function strength(levels, constraint) {
  const speed = [levels.deploymentFrequency, levels.changeLeadTime];
  if (speed.every((level) => level && rank(level) < rank(levels[constraint]))) {
    const best = speed.reduce((a, b) => (rank(a) >= rank(b) ? a : b));
    return `Ships at ${DORA_LEVEL_LABELS[best]} speed`;
  }
  const better = Object.entries(levels).filter(
    ([key, level]) => key !== constraint && level && rank(level) < rank(levels[constraint]),
  );
  if (better.length === 0) return null;
  const [key, level] = better.sort((a, b) => rank(a[1]) - rank(b[1]))[0];
  const names = {
    deploymentFrequency: 'Deploys',
    changeLeadTime: 'Changes ship',
    failedDeploymentRecoveryTime: 'Recovers',
  };
  return key === 'changeFailRate'
    ? `Deployments rarely fail (${DORA_LEVEL_LABELS[level]})`
    : `${names[key]} at ${DORA_LEVEL_LABELS[level]} pace`;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The headline for a doraProfile() result and the metrics it came from, e.g. "Ships at
 * Elite speed, but 1 in 6 deployments fails." Null when nothing can be rated.
 */
export function describeFinding(metrics, { levels, overall, constraint }) {
  if (!overall) return null;
  if (overall === 'elite') return 'Elite on every rated metric.';
  const weak = weakness(constraint, metrics[constraint]);
  const strong = strength(levels, constraint);
  return strong ? `${strong}, but ${weak}.` : `${capitalize(weak)}.`;
}
