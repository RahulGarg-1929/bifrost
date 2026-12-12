import { formatDuration } from '../../lib/format.js';

// How each DORA metric is shown on the dashboard: its value, the detail under it, and how
// a change against the previous window is worked out and labelled.

export const NO_DATA = 'No data';

// U+2212, the typographic minus: the same width as "+", so signed numbers line up.
const MINUS = '−';

const isMissing = (value) => value === null || value === undefined || Number.isNaN(value);

const plural = (count, noun) => `${count} ${count === 1 ? noun : `${noun}s`}`;

/** A share (0.1234) as a percentage with one decimal ("12.3%"), or "No data". */
export function formatRate(rate) {
  return isMissing(rate) ? NO_DATA : `${(rate * 100).toFixed(1)}%`;
}

/** Deployments per week with one decimal ("16.1 / week"), or "No data". */
export function formatPerWeek(perWeek) {
  return isMissing(perWeek) ? NO_DATA : `${perWeek.toFixed(1)} / week`;
}

/** A median in seconds ("3h 20m"), or "No data" (formatDuration alone shows an em dash). */
export function formatMedian(seconds) {
  return isMissing(seconds) ? NO_DATA : formatDuration(seconds);
}

// formatDuration clamps negative numbers to 0, so a delta is formatted as its absolute
// value and the sign is added here: a drop of 4800 s reads "−1h 20m", not "0s".
const signed = (formatAbsolute) => (delta) =>
  `${delta < 0 ? MINUS : '+'}${formatAbsolute(Math.abs(delta))}`;

// Deltas are rounded to what the card shows, so two values that look the same are
// "Unchanged" rather than better or worse by an invisible amount.
const tenthsDelta = (scale) => (current, previous) =>
  (Math.round(current * scale) - Math.round(previous * scale)) / 10;

export const METRIC_CARDS = Object.freeze([
  {
    key: 'deploymentFrequency',
    label: 'Deployment frequency',
    lowerIsBetter: false,
    value: (metric) => metric.perWeek,
    format: formatPerWeek,
    delta: tenthsDelta(10),
    formatDelta: signed((perWeek) => `${perWeek.toFixed(1)} / week`),
    detail: (metric, days) => `${plural(metric.total, 'deployment')} in ${days} days`,
  },
  {
    key: 'changeLeadTime',
    label: 'Change lead time',
    lowerIsBetter: true,
    value: (metric) => metric.medianSeconds,
    format: formatMedian,
    delta: (current, previous) => Math.round(current) - Math.round(previous),
    formatDelta: signed(formatDuration),
    detail: (metric) =>
      metric.sampleSize
        ? `Median of ${plural(metric.sampleSize, 'change')}`
        : 'No successful deployments with a commit time',
  },
  {
    key: 'changeFailRate',
    label: 'Change fail rate',
    lowerIsBetter: true,
    value: (metric) => metric.rate,
    format: formatRate,
    delta: tenthsDelta(1000),
    formatDelta: signed((points) => `${points.toFixed(1)} pts`),
    detail: (metric) => `${metric.failed} of ${plural(metric.total, 'deployment')} failed`,
  },
  {
    key: 'failedDeploymentRecoveryTime',
    label: 'Failed deployment recovery time',
    lowerIsBetter: true,
    value: (metric) => metric.medianSeconds,
    format: formatMedian,
    delta: (current, previous) => Math.round(current) - Math.round(previous),
    formatDelta: signed(formatDuration),
    detail: (metric) => `${metric.recovered} recovered · ${metric.unresolved} unresolved`,
  },
  {
    key: 'deploymentReworkRate',
    label: 'Deployment rework rate',
    lowerIsBetter: true,
    value: (metric) => metric.rate,
    format: formatRate,
    delta: tenthsDelta(1000),
    formatDelta: signed((points) => `${points.toFixed(1)} pts`),
    detail: (metric) =>
      `${metric.rework} of ${plural(metric.total, 'deployment')} ${
        metric.rework === 1 ? 'was a hotfix' : 'were hotfixes'
      }`,
  },
]);

/**
 * The change from `previous` to `current` for one card: { direction, delta }, where
 * direction is "better", "worse" or "unchanged". Null when either value is missing,
 * because "no data" cannot be compared.
 */
export function compareMetric(current, previous, card) {
  if (isMissing(current) || isMissing(previous)) return null;
  const delta = card.delta(current, previous);
  if (delta === 0) return { direction: 'unchanged', delta: 0 };
  const improved = card.lowerIsBetter ? delta < 0 : delta > 0;
  return { direction: improved ? 'better' : 'worse', delta };
}
