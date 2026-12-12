import { Deployment } from '../deployments/deployment.model.js';
import { Incident } from '../incidents/incident.model.js';
import { assertKnownEnvironment } from '../projects/environments.js';
import { computeDoraMetrics, dailySeries, DAY_MS, deploymentTimeline } from './dora.js';
import { findInsights } from './insights.js';

function defaultEnvironment(project) {
  return project.environments.includes('production') ? 'production' : project.environments.at(-1);
}

// Windows end at the next UTC midnight, so "last 30 days" is 30 whole days including today
// and every day in the chart is a full calendar day.
function windowsEndingToday(days, now = new Date()) {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const from = new Date(to.getTime() - days * DAY_MS);
  const previousFrom = new Date(from.getTime() - days * DAY_MS);
  return { to, from, previousFrom };
}

// Trend lines step through the window in equal parts: 5 days at a time over 30 days (6
// points), 10 days over 90 (9 points). Shorter steps would leave too few deployments in each
// to say anything; longer ones would hide the shape.
function trendStepDays(days) {
  return days <= 30 ? 5 : 10;
}

/**
 * The same metrics worked out for each step of the window, oldest first, for the small
 * trend lines on the dashboard. Each point is { from, to, metrics }.
 */
function trendOf(input, { from, to, days }) {
  const stepMs = trendStepDays(days) * DAY_MS;
  const points = [];
  for (let start = from.getTime(); start < to.getTime(); start += stepMs) {
    const pointFrom = new Date(start);
    const pointTo = new Date(Math.min(start + stepMs, to.getTime()));
    points.push({
      from: pointFrom,
      to: pointTo,
      metrics: computeDoraMetrics({ ...input, from: pointFrom, to: pointTo }),
    });
  }
  return points;
}

/**
 * DORA metrics for one environment of a project, for the last `days` days and for the
 * `days` before that, so the dashboard can show whether things are getting better.
 *
 * Two small queries load everything (both use indexes), and the numbers are worked out in
 * JavaScript by the pure functions in dora.js. A project has hundreds of deployments in
 * 180 days, not millions; if that changed, the counting would move into a $group pipeline.
 */
export async function getProjectMetrics(project, { days, environment }) {
  const env = environment ?? defaultEnvironment(project);
  assertKnownEnvironment(project, env, 'query');

  const { to, from, previousFrom } = windowsEndingToday(days);

  const deployments = await Deployment.find({
    projectId: project._id,
    environment: env,
    deployedAt: { $gte: previousFrom },
  })
    .sort({ deployedAt: 1, _id: 1 })
    .select('status committedAt deployedAt isHotfix commitSha')
    .lean();

  const incidents = await Incident.find({
    projectId: project._id,
    causedByDeploymentId: { $in: deployments.map((d) => d._id) },
  })
    .select('causedByDeploymentId startedAt resolvedAt title severity')
    .lean();

  const incidentsByDeployment = new Map();
  for (const incident of incidents) {
    const key = String(incident.causedByDeploymentId);
    incidentsByDeployment.set(key, [...(incidentsByDeployment.get(key) ?? []), incident]);
  }

  const input = { deployments, incidentsByDeployment };
  return {
    environment: env,
    days,
    window: { from, to },
    previousWindow: { from: previousFrom, to: from },
    metrics: computeDoraMetrics({ ...input, from, to }),
    previous: computeDoraMetrics({ ...input, from: previousFrom, to: from }),
    series: dailySeries({ ...input, from, to }),
    trend: trendOf(input, { from, to, days }),
    insights: findInsights({ ...input, from, to }),
    timeline: deploymentTimeline({ ...input, from, to }),
  };
}
