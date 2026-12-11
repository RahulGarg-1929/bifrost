// The five DORA metrics, as pure functions: plain data in, numbers out, no database.
// That keeps the formulas easy to read, test and argue about.
//
// Definitions used here (also in the README):
// - A deployment counts as failed when its status is "failed" or "rolled_back", or when an
//   incident blames it. That covers both "the deploy itself broke" and "it caused an outage".
// - Change lead time: commit to deploy, for successful deployments that know their commit time.
// - Failed deployment recovery time: for a failure with incidents, from the first incident
//   starting to the last one being resolved; without incidents, from the deploy to the next
//   healthy deploy to the same environment. Failures not yet recovered are counted, not timed.
// - Deployment rework rate: unplanned (hotfix) deployments as a share of all deployments.
// Medians, not averages, so one very slow change does not hide what is typical.
// A metric with nothing to measure is null, never 0: "no data" and "zero" are different.

export const DAY_MS = 24 * 60 * 60 * 1000;

export function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const round = (value, digits = 0) => (value === null ? null : Number(value.toFixed(digits)));

const seconds = (from, to) => (to.getTime() - from.getTime()) / 1000;

export function isFailedDeployment(deployment, incidents) {
  return deployment.status !== 'success' || incidents.length > 0;
}

/**
 * Seconds until service was restored after a failed deployment, or null if it has not been yet.
 * `laterDeployments` must be sorted by deployedAt, oldest first.
 */
export function recoverySeconds(deployment, incidents, laterDeployments, incidentsOf) {
  if (incidents.length > 0) {
    if (incidents.some((incident) => !incident.resolvedAt)) return null;
    const start = Math.min(...incidents.map((i) => i.startedAt.getTime()));
    const end = Math.max(...incidents.map((i) => i.resolvedAt.getTime()));
    return (end - start) / 1000;
  }

  const fix = laterDeployments.find(
    (later) =>
      later.deployedAt > deployment.deployedAt && !isFailedDeployment(later, incidentsOf(later)),
  );
  return fix ? seconds(deployment.deployedAt, fix.deployedAt) : null;
}

/**
 * @param {object} input
 * @param {Array} input.deployments one environment's deployments, oldest first. May include
 *   deployments after `to`; they are only used to find when a failure was fixed.
 * @param {Map<string, Array>} input.incidentsByDeployment incidents keyed by deployment id
 * @param {Date} input.from start of the window (inclusive)
 * @param {Date} input.to end of the window (exclusive)
 */
export function computeDoraMetrics({ deployments, incidentsByDeployment, from, to }) {
  const incidentsOf = (deployment) => incidentsByDeployment.get(String(deployment._id)) ?? [];
  const inWindow = deployments.filter((d) => d.deployedAt >= from && d.deployedAt < to);
  const total = inWindow.length;
  const days = (to - from) / DAY_MS;

  const failed = inWindow.filter((d) => isFailedDeployment(d, incidentsOf(d)));
  const hotfixes = inWindow.filter((d) => d.isHotfix);

  const leadTimes = inWindow
    .filter((d) => d.status === 'success' && d.committedAt)
    .map((d) => seconds(d.committedAt, d.deployedAt));

  const recoveries = failed
    .map((d) => recoverySeconds(d, incidentsOf(d), deployments, incidentsOf))
    .filter((value) => value !== null);

  return {
    deploymentFrequency: {
      total,
      perWeek: round((total / days) * 7, 2),
    },
    changeLeadTime: {
      medianSeconds: round(median(leadTimes)),
      sampleSize: leadTimes.length,
    },
    changeFailRate: {
      rate: total ? round(failed.length / total, 4) : null,
      failed: failed.length,
      total,
    },
    failedDeploymentRecoveryTime: {
      medianSeconds: round(median(recoveries)),
      recovered: recoveries.length,
      unresolved: failed.length - recoveries.length,
    },
    deploymentReworkRate: {
      rate: total ? round(hotfixes.length / total, 4) : null,
      rework: hotfixes.length,
      total,
    },
  };
}

/** One entry per UTC day in [from, to): how many deployments, and how many failed. */
export function dailySeries({ deployments, incidentsByDeployment, from, to }) {
  const incidentsOf = (deployment) => incidentsByDeployment.get(String(deployment._id)) ?? [];
  const series = [];

  for (let day = from.getTime(); day < to.getTime(); day += DAY_MS) {
    series.push({ date: new Date(day).toISOString().slice(0, 10), deployments: 0, failed: 0 });
  }
  for (const deployment of deployments) {
    if (deployment.deployedAt < from || deployment.deployedAt >= to) continue;
    const bucket = series[Math.floor((deployment.deployedAt - from) / DAY_MS)];
    bucket.deployments += 1;
    if (isFailedDeployment(deployment, incidentsOf(deployment))) bucket.failed += 1;
  }
  return series;
}
