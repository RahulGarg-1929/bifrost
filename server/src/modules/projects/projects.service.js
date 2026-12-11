import { AppError } from '../../lib/AppError.js';
import { slugify } from '../../lib/slugify.js';
import { ApiKey } from '../apiKeys/apiKey.model.js';
import { Deployment } from '../deployments/deployment.model.js';
import { Incident } from '../incidents/incident.model.js';
import { Project } from './project.model.js';

function slugTaken() {
  return AppError.conflict('You already have a project with this slug', [
    { path: 'slug', message: 'Already in use. Choose another slug.' },
  ]);
}

export async function listProjects(ownerId) {
  return Project.find({ ownerId }).sort({ createdAt: -1 });
}

export async function createProject(ownerId, input) {
  const slug = input.slug ?? slugify(input.name);
  try {
    return await Project.create({ ...input, slug, ownerId });
  } catch (err) {
    if (err?.code === 11000) throw slugTaken();
    throw err;
  }
}

// Filtering by owner as well as id means another user's project is simply "not found".
// We answer 404 rather than 403 so the API does not confirm that the id exists.
export async function findOwnedProject(ownerId, projectId) {
  const project = await Project.findOne({ _id: projectId, ownerId });
  if (!project) throw AppError.notFound('Project not found');
  return project;
}

export async function updateProject(project, changes) {
  project.set(changes);
  try {
    return await project.save();
  } catch (err) {
    if (err?.code === 11000) throw slugTaken();
    throw err;
  }
}

// Children first, then the project. If this stops half way, the project is still there and
// the user can delete it again; we never leave records pointing at a project that is gone.
// (No transaction: it needs a replica set, which the local and test databases are not.)
export async function deleteProject(project) {
  await Incident.deleteMany({ projectId: project._id });
  await Deployment.deleteMany({ projectId: project._id });
  await ApiKey.deleteMany({ projectId: project._id });
  await project.deleteOne();
}
