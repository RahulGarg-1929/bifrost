import { INCIDENT_SEVERITIES } from '@bifrost/shared';
import { AppError } from '../../lib/AppError.js';
import { median } from '../metrics/dora.js';
import { Deployment } from '../deployments/deployment.model.js';
import { assertKnownEnvironment } from '../projects/environments.js';
import { Incident } from './incident.model.js';

// An incident can only blame a deployment of the same project. Without this check, a user
// could link (and so learn about) a deployment id from someone else's project.
async function assertDeploymentInProject(project, deploymentId) {
  if (!deploymentId) return;
  const exists = await Deployment.exists({ _id: deploymentId, projectId: project._id });
  if (!exists) {
    throw AppError.badRequest('Invalid request', [
      {
        location: 'body',
        path: 'causedByDeploymentId',
        message: 'No deployment with this id in this project',
      },
    ]);
  }
}

export async function createIncident(project, input) {
  assertKnownEnvironment(project, input.environment);
  await assertDeploymentInProject(project, input.causedByDeploymentId);

  return Incident.create({
    ...input,
    projectId: project._id,
    startedAt: input.startedAt ?? new Date(),
  });
}

export async function listIncidents(project, { page, limit, status, severity, environment }) {
  const filter = { projectId: project._id };
  if (status === 'open') filter.resolvedAt = null;
  if (status === 'resolved') filter.resolvedAt = { $ne: null };
  if (severity) filter.severity = severity;
  if (environment) filter.environment = environment;

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .sort({ startedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);

  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function findIncident(project, incidentId) {
  const incident = await Incident.findOne({ _id: incidentId, projectId: project._id });
  if (!incident) throw AppError.notFound('Incident not found');
  return incident;
}

export async function updateIncident(project, incident, changes) {
  if (changes.environment) assertKnownEnvironment(project, changes.environment);
  await assertDeploymentInProject(project, changes.causedByDeploymentId);

  incident.set(changes);
  return incident.save(); // the model's timeline rules run here, on the merged values
}

export async function deleteIncident(incident) {
  await incident.deleteOne();
}

const SUMMARY_DAYS = 30;

/**
 * The incidents page's "at a glance" table: for the last 30 days, per severity, how many
 * incidents started, how many are still open, the median time to resolve the rest, and how
 * many a deployment was blamed for. Every severity is listed, with zeros, so the table keeps
 * its shape. Also returns every open incident, whenever it started, so none is missed.
 */
export async function incidentSummary(project, now = new Date()) {
  const from = new Date(now.getTime() - SUMMARY_DAYS * 24 * 60 * 60 * 1000);
  const [recent, open] = await Promise.all([
    Incident.find({ projectId: project._id, startedAt: { $gte: from } })
      .select('severity startedAt resolvedAt causedByDeploymentId')
      .lean(),
    Incident.find({ projectId: project._id, resolvedAt: null }).sort({ startedAt: -1 }),
  ]);

  const bySeverity = INCIDENT_SEVERITIES.map((severity) => {
    const rows = recent.filter((i) => i.severity === severity);
    const times = rows.filter((i) => i.resolvedAt).map((i) => (i.resolvedAt - i.startedAt) / 1000);
    const middle = median(times);
    return {
      severity,
      count: rows.length,
      open: rows.filter((i) => !i.resolvedAt).length,
      medianRecoverySeconds: middle === null ? null : Math.round(middle),
      fromDeployment: rows.filter((i) => i.causedByDeploymentId).length,
    };
  });

  return { days: SUMMARY_DAYS, bySeverity, open };
}
