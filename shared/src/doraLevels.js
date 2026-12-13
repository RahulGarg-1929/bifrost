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
    // Drawn on a straight scale; times and frequencies use a log scale (see levelPosition).
    scale: 'linear',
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

// The API reports deployments a week to two decimals, so exactly once a month (1 deploy in
// 30 days, 7 / 30 = 0.2333...) arrives as 0.23. Half a hundredth of slack keeps a value that
// was rounded down on the line it really reached.
const PER_WEEK_PRECISION = 0.005;

function meets(benchmark, value, limit) {
  if (benchmark.higherIsBetter) return value + PER_WEEK_PRECISION >= limit;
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

// ---------------------------------------------------------------------------------------
// The level scale as a ruler: where a value sits from Low (0) to Elite (1).
//
// Each level gets a quarter of the ruler, Low on the left. Inside a level the value is
// placed between that level's two cut-offs, on a log scale for times and frequencies
// (a week to a day is as big a step as a day to under three hours) and a straight scale
// for rates. Low and Elite have only one cut-off, so their far edge is set at four times
// past it (twice for rates, and 0% for Elite's change fail rate); values beyond are pinned
// to the end of the ruler.

const FAR_EDGE = 4;

function rulerEdges(benchmark) {
  const { elite, high, medium } = benchmark.thresholds;
  if (benchmark.higherIsBetter) {
    return [medium.limit / FAR_EDGE, medium.limit, high.limit, elite.limit, elite.limit * FAR_EDGE];
  }
  if (benchmark.scale === 'linear') {
    return [medium.limit * 2, medium.limit, high.limit, elite.limit, 0];
  }
  return [medium.limit * FAR_EDGE, medium.limit, high.limit, elite.limit, elite.limit / FAR_EDGE];
}

/**
 * Where a metric sits on the Low-to-Elite ruler, from 0 (far Low) to 1 (far Elite), or null
 * without data. The four levels each take a quarter: Low 0 to 0.25, Medium to 0.5, High to
 * 0.75, Elite to 1.
 */
export function levelPosition(key, metric) {
  const benchmark = DORA_BENCHMARKS[key];
  const value = metric ? benchmark.value(metric) : null;
  if (!isNumber(value)) return null;

  const linear = benchmark.scale === 'linear';
  // Log of zero is minus infinity; a tiny floor keeps "0 deployments" at the far left.
  const along = (v) => (linear ? v : Math.log(Math.max(v, 1e-9)));
  const edges = rulerEdges(benchmark).map(along);
  // The same slack as meets(), so a value rated Medium is drawn in Medium's quarter.
  const x = along(benchmark.higherIsBetter ? value + PER_WEEK_PRECISION : value);

  for (let band = 0; band < 4; band += 1) {
    const [start, end] = [edges[band], edges[band + 1]];
    const fraction = (x - start) / (end - start);
    if (fraction <= 1 || band === 3) {
      return Math.min(1, Math.max(0, (band + Math.min(1, Math.max(0, fraction))) / 4));
    }
  }
  return null; // not reached
}

/**
 * What it would take for one metric to reach the next level up, in numbers the dashboard
 * can phrase: null when the metric is elite or has no data. `days` is the window length,
 * needed to turn "deploys a week" into a count.
 *
 * - deploymentFrequency: { kind: 'moreDeployments', count, perWeek }
 * - changeFailRate:      { kind: 'fewerFailures', count, total, limit }
 * - lead and recovery:   { kind: 'fasterMedian', targetSeconds, currentSeconds }
 *
 * Each also carries `level`, the level it would reach.
 */
export function nextLevelGap(key, metric, days) {
  const current = classifyMetric(key, metric);
  if (!current || current === 'elite') return null;
  const level = DORA_LEVELS[DORA_LEVELS.indexOf(current) - 1];
  const { limit } = DORA_BENCHMARKS[key].thresholds[level];

  if (key === 'deploymentFrequency') {
    // perWeek >= limit means total >= limit * days / 7 deployments in the window.
    const needed = Math.ceil((limit * days) / 7 - 1e-9);
    return { level, kind: 'moreDeployments', count: needed - metric.total, perWeek: limit };
  }
  if (key === 'changeFailRate') {
    // failed / total <= limit; the epsilon keeps 0.1 * 70 = 7.000000000000001 at 7.
    const allowed = Math.floor(limit * metric.total + 1e-9);
    return {
      level,
      kind: 'fewerFailures',
      count: metric.failed - allowed,
      total: metric.total,
      limit,
    };
  }
  return {
    level,
    kind: 'fasterMedian',
    targetSeconds: limit,
    currentSeconds: metric.medianSeconds,
  };
}
