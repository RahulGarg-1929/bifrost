import { AppError } from '../../lib/AppError.js';
import { Deployment } from './deployment.model.js';

// The environment list lives on the project, so this check cannot be done by the Zod schema.
function assertKnownEnvironment(project, environment) {
  if (!project.environments.includes(environment)) {
    throw AppError.badRequest('Invalid request', [
      {
        location: 'body',
        path: 'environment',
        message: `Unknown environment. This project has: ${project.environments.join(', ')}`,
      },
    ]);
  }
}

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

  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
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

export async function deleteDeployment(deployment) {
  await deployment.deleteOne();
}
