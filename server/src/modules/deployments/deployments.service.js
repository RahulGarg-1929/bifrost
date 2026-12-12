import { AppError } from '../../lib/AppError.js';
import { Incident } from '../incidents/incident.model.js';
import { isFailedDeployment, recoverySeconds } from '../metrics/dora.js';
import { assertKnownEnvironment } from '../projects/environments.js';
import { Deployment } from './deployment.model.js';

function newDeployment(project, input, source) {
  return {
    ...input,
    projectId: project._id,
    source,
    deployedAt: input.deployedAt ?? new Date(),
  };
}

/**
 * Records a deployment reported by CI. Safe to retry: sending the same externalId again
 * returns the deployment stored the first time, with created: false, and changes nothing.
 *
 * We insert first and let the unique index reject a duplicate, instead of looking first and
 * inserting after. Two retries that arrive at the same moment cannot both pass a "look first"
 * check, because the database decides, not our code.
 */
export async function ingestDeployment(project, input) {
  assertKnownEnvironment(project, input.environment);
  try {
    const deployment = await Deployment.create(newDeployment(project, input, 'ci'));
    return { deployment, created: true };
  } catch (err) {
    if (err?.code !== 11000) throw err;
    const deployment = await Deployment.findOne({
      projectId: project._id,
      externalId: input.externalId,
    });
    return { deployment, created: false };
  }
}

// Recorded by a person from the UI. A repeated externalId here is a mistake, so it is a 409.
export async function createDeployment(project, input) {
  assertKnownEnvironment(project, input.environment);
  try {
    return await Deployment.create(newDeployment(project, input, 'manual'));
  } catch (err) {
    if (err?.code === 11000) {
      throw AppError.conflict('A deployment with this externalId already exists', [
        { path: 'externalId', message: 'Already recorded' },
      ]);
    }
    throw err;
  }
}

export async function listDeployments(project, { page, limit, environment, status, from, to }) {
  const filter = { projectId: project._id };
  if (environment) filter.environment = environment;
  if (status) filter.status = status;
  if (from || to) {
    filter.deployedAt = {};
    if (from) filter.deployedAt.$gte = from;
    if (to) filter.deployedAt.$lte = to;
  }

  const [items, total] = await Promise.all([
    Deployment.find(filter)
      .sort({ deployedAt: -1, _id: -1 }) // _id breaks ties so pages never overlap
      .skip((page - 1) * limit)
      .limit(limit),
    Deployment.countDocuments(filter),
  ]);

  // How many incidents blame each deployment on the page, so a deploy that shipped fine and
  // then caused an outage can say so in the list (it counts as failed in the metrics).
  const counts = await Incident.aggregate([
    { $match: { causedByDeploymentId: { $in: items.map((d) => d._id) } } },
    { $group: { _id: '$causedByDeploymentId', count: { $sum: 1 } } },
  ]);
  const incidentsOf = new Map(counts.map((c) => [String(c._id), c.count]));
  const withIncidents = items.map((d) => ({
    ...d.toJSON(),
    causedIncidents: incidentsOf.get(String(d._id)) ?? 0,
  }));

  return {
    items: withIncidents,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function findDeployment(project, deploymentId) {
  const deployment = await Deployment.findOne({ _id: deploymentId, projectId: project._id });
  if (!deployment) throw AppError.notFound('Deployment not found');
  return deployment;
}

export async function updateDeployment(deployment, changes) {
  deployment.set(changes);
  return deployment.save();
}

// Incidents blamed on this deployment stay, but lose the link instead of pointing at nothing.
export async function deleteDeployment(deployment) {
  await Incident.updateMany(
    { causedByDeploymentId: deployment._id },
    { $set: { causedByDeploymentId: null } },
  );
  await deployment.deleteOne();
}

/**
 * What happened to one deployment, for its "change story": the incidents blamed on it and,
 * if it failed, how and when service came back. Recovery is worked out by the same function
 * as the recovery-time metric: with incidents, from the first one starting to the last one
 * resolved; without, until the next healthy deployment to the same environment, which is
 * returned as `fixedBy`.
 */
export async function deploymentStory(project, deployment) {
  const incidents = await Incident.find({ causedByDeploymentId: deployment._id })
    .sort({ startedAt: 1 })
    .select('title severity startedAt resolvedAt')
    .lean();
  const failed = isFailedDeployment(deployment, incidents);
  if (!failed) return { failed, incidents: [], recoverySeconds: null, fixedBy: null };

  // Later deployments to the same environment, with the incidents that blame them, so a
  // "fix" that itself caused an incident is not counted as one.
  const later = await Deployment.find({
    projectId: project._id,
    environment: deployment.environment,
    deployedAt: { $gt: deployment.deployedAt },
  })
    .sort({ deployedAt: 1, _id: 1 })
    .limit(50)
    .lean();
  const laterIncidents = await Incident.find({
    causedByDeploymentId: { $in: later.map((d) => d._id) },
  })
    .select('causedByDeploymentId')
    .lean();
  const blamed = new Set(laterIncidents.map((i) => String(i.causedByDeploymentId)));
  const incidentsOf = (d) => (blamed.has(String(d._id)) ? [{}] : []);

  const fix = later.find((d) => !isFailedDeployment(d, incidentsOf(d)));
  const seconds = recoverySeconds(deployment, incidents, later, incidentsOf);
  return {
    failed,
    incidents: incidents.map((i) => ({
      id: String(i._id),
      title: i.title,
      severity: i.severity,
      startedAt: i.startedAt,
      resolvedAt: i.resolvedAt ?? null,
    })),
    recoverySeconds: seconds === null ? null : Math.round(seconds),
    fixedBy: fix
      ? {
          id: String(fix._id),
          commitSha: fix.commitSha ?? null,
          deployedAt: fix.deployedAt,
          isHotfix: Boolean(fix.isHotfix),
        }
      : null,
  };
}
