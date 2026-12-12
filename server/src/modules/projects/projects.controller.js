import { getProjectsOverview } from '../metrics/overview.js';
import { createProject, deleteProject, listProjects, updateProject } from './projects.service.js';

export async function list(req, res) {
  res.json({ data: await listProjects(req.user._id) });
}

export async function overview(req, res) {
  res.json({ data: await getProjectsOverview(await listProjects(req.user._id)) });
}

export async function create(req, res) {
  const project = await createProject(req.user._id, req.valid.body);
  res.status(201).json({ data: project });
}

export function show(req, res) {
  res.json({ data: req.project });
}

export async function update(req, res) {
  res.json({ data: await updateProject(req.project, req.valid.body) });
}

export async function remove(req, res) {
  await deleteProject(req.project);
  res.status(204).end();
}
