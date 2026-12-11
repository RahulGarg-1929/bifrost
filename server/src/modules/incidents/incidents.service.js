import { AppError } from '../../lib/AppError.js';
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
