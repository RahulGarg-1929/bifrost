import { doraProfile } from '@bifrost/shared';
import { Deployment } from '../deployments/deployment.model.js';
import { Incident } from '../incidents/incident.model.js';
import { getProjectMetrics } from './metrics.service.js';

const OVERVIEW_DAYS = 30;

/**
 * One line of health per project for the projects page: the DORA level of its main
 * environment over the last 30 days, the daily deployments behind it, the latest deployment
 * in any environment, and how many incidents are open right now.
 *
 * It reuses the dashboard's own calculation (getProjectMetrics), so a card and its dashboard
 * can never disagree. That is a few queries per project, run in parallel: fine for the
 * handful of projects a team has. With hundreds it would become one aggregation instead.
 */
export async function getProjectsOverview(projects) {
  return Promise.all(projects.map(projectOverview));
}

async function projectOverview(project) {
  const [metrics, lastDeployment, openIncidents] = await Promise.all([
    getProjectMetrics(project, { days: OVERVIEW_DAYS }),
    Deployment.findOne({ projectId: project._id })
      .sort({ deployedAt: -1, _id: -1 })
      .select('environment status commitSha deployedAt'),
    Incident.countDocuments({ projectId: project._id, resolvedAt: null }),
  ]);
  const deployments = metrics.metrics.deploymentFrequency.total;
  // With nothing deployed there is nothing to rate (the dashboard shows an empty state too).
  const profile = deployments > 0 ? doraProfile(metrics.metrics) : null;

  return {
    projectId: project.id,
    environment: metrics.environment,
    days: OVERVIEW_DAYS,
    level: profile?.overall ?? null,
    constraint: profile?.constraint ?? null,
    // Every metric's value and level, for the projects table; the same numbers as the
    // project's dashboard over the same window.
    metrics: metrics.metrics,
    levels: profile?.levels ?? null,
    deployments,
    series: metrics.series,
    // Each deployment in the window, oldest first, trimmed to what the projects page's dial
    // draws: one tick per deployment, failures and hotfixes marked.
    timeline: metrics.timeline.map((d) => ({
      deployedAt: d.deployedAt,
      failed: d.failed,
      isHotfix: d.isHotfix,
      leadSeconds: d.leadSeconds,
      recoverySeconds: d.recoverySeconds,
    })),
    lastDeployment: lastDeployment && {
      environment: lastDeployment.environment,
      status: lastDeployment.status,
      commitSha: lastDeployment.commitSha ?? null,
      deployedAt: lastDeployment.deployedAt,
    },
    openIncidents,
  };
}
