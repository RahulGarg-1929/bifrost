import {
  createDeployment,
  deleteDeployment,
  deploymentStory,
  findDeployment,
  listDeployments,
  updateDeployment,
} from './deployments.service.js';

export async function list(req, res) {
  const { items, meta } = await listDeployments(req.project, req.valid.query);
  res.json({ data: items, meta });
}

export async function create(req, res) {
  const deployment = await createDeployment(req.project, req.valid.body);
  res.status(201).json({ data: deployment });
}

export async function show(req, res) {
  res.json({ data: await findDeployment(req.project, req.valid.params.deploymentId) });
}

export async function story(req, res) {
  const deployment = await findDeployment(req.project, req.valid.params.deploymentId);
  res.json({ data: await deploymentStory(req.project, deployment) });
}

export async function update(req, res) {
  const deployment = await findDeployment(req.project, req.valid.params.deploymentId);
  res.json({ data: await updateDeployment(deployment, req.valid.body) });
}

export async function remove(req, res) {
  const deployment = await findDeployment(req.project, req.valid.params.deploymentId);
  await deleteDeployment(deployment);
  res.status(204).end();
}
