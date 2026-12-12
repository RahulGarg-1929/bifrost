// DORA performance levels: where a team's numbers sit against the benchmarks published in
// the DORA "Accelerate State of DevOps" report (2024). Pure functions, so the dashboard
// and anything else (a badge, a CLI) classify metrics the same way.
//
// The report gives a typical value per cluster, not exact cut-offs, and its bands leave gaps
// (and, for change fail rate, medium (10%) sits below high (20%)). So the cut-offs below are
// the report's values put in order and joined up, so every number gets exactly one level:
//
//   Metric                   Elite         High          Medium          Low
//   Deployment frequency     daily+        weekly+       monthly+        less often
//   Change lead time         < 1 day       < 1 week      < 1 month       1 month or more
//   Change fail rate         <= 5%         <= 10%        <= 20%          above 20%
//   Recovery time            < 1 hour      < 1 day       < 1 week        1 week or more
//
// Deployment rework rate is newer and the report gives no levels for it, so it is not rated.

const HOUR = 3600;
const DAY = 24 * HOUR;

export const DORA_LEVELS = Object.freeze(['elite', 'high', 'medium', 'low']);

export const DORA_LEVEL_LABELS = Object.freeze({
  elite: 'Elite',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
});

// For each rated metric: how to read its number from the metrics API response, which
// direction is better, and the cut-off for elite, high and medium (anything else is low).
// `goal` describes what it takes to reach that level, for the "focus next" hint.
export const DORA_BENCHMARKS = Object.freeze({
  deploymentFrequency: {
    label: 'Deployment frequency',
    value: (metric) => metric.perWeek,
    higherIsBetter: true,
    thresholds: {
      elite: { limit: 7, goal: 'deploy at least once a day' },
      high: { limit: 1, goal: 'deploy at least once a week' },
      medium: { limit: 7 / 30, goal: 'deploy at least once a month' },
    },
  },
  changeLeadTime: {
    label: 'Change lead time',
    value: (metric) => metric.medianSeconds,
    higherIsBetter: false,
    thresholds: {
      elite: { limit: DAY, goal: 'ship a typical change in under a day' },
      high: { limit: 7 * DAY, goal: 'ship a typical change in under a week' },
      medium: { limit: 30 * DAY, goal: 'ship a typical change in under a month' },
    },
  },
  changeFailRate: {
    label: 'Change fail rate',
    value: (metric) => metric.rate,
    higherIsBetter: false,
    // Rates are inclusive ("5% or less"); the time-based cut-offs are strict ("under").
    inclusive: true,
    thresholds: {
      elite: { limit: 0.05, goal: 'keep failed deployments to 5% or less' },
      high: { limit: 0.1, goal: 'keep failed deployments to 10% or less' },
      medium: { limit: 0.2, goal: 'keep failed deployments to 20% or less' },
    },
  },
  failedDeploymentRecoveryTime: {
    label: 'Failed deployment recovery time',
    value: (metric) => metric.medianSeconds,
    higherIsBetter: false,
    thresholds: {
      elite: { limit: HOUR, goal: 'recover from a failed deployment in under an hour' },
      high: { limit: DAY, goal: 'recover from a failed deployment in under a day' },
      medium: { limit: 7 * DAY, goal: 'recover from a failed deployment in under a week' },
    },
  },
});

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

function meets(benchmark, value, limit) {
  if (benchmark.higherIsBetter) return value >= limit;
  return benchmark.inclusive ? value <= limit : value < limit;
}

/**
 * The level ("elite", "high", "medium" or "low") of one metric, given its entry from the
 * metrics API (e.g. { perWeek: 16.1, total: 69 }). Null when the metric has no data, since
 * "no data" is not the same as doing badly.
 */
export function classifyMetric(key, metric) {
  const benchmark = DORA_BENCHMARKS[key];
  const value = metric ? benchmark.value(metric) : null;
  if (!isNumber(value)) return null;
  for (const level of ['elite', 'high', 'medium']) {
    if (meets(benchmark, value, benchmark.thresholds[level].limit)) return level;
  }
  return 'low';
}

/**
 * Rates every metric and finds the team's constraint: the weakest rated metric. Its level is
 * the overall level, because delivery is only as fast and as safe as its weakest part (the
 * report itself clusters teams on all metrics at once; this is a simpler, explainable proxy).
 * Ties go to the metric listed first. `next` is the level above the constraint and what
 * reaching it takes; null when everything is elite.
 *
 * Returns { levels, overall, constraint, next }, with overall and constraint null when no
 * metric has data.
 */
export function doraProfile(metrics) {
  const levels = {};
  let constraint = null;
  for (const key of Object.keys(DORA_BENCHMARKS)) {
    levels[key] = classifyMetric(key, metrics?.[key]);
    const rank = DORA_LEVELS.indexOf(levels[key]);
    if (rank !== -1 && (constraint === null || rank > DORA_LEVELS.indexOf(levels[constraint]))) {
      constraint = key;
    }
  }

  const overall = constraint ? levels[constraint] : null;
  let next = null;
  if (overall && overall !== 'elite') {
    const level = DORA_LEVELS[DORA_LEVELS.indexOf(overall) - 1];
    next = { level, goal: DORA_BENCHMARKS[constraint].thresholds[level].goal };
  }

  return { levels, overall, constraint, next };
}
