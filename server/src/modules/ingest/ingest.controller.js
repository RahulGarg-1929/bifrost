import { ingestDeployment } from '../deployments/deployments.service.js';

// 201 the first time, 200 with the stored deployment on a retry. The header tells the
// caller (and anyone reading CI logs) that nothing new was recorded.
export async function ingestDeploymentHandler(req, res) {
  const { deployment, created } = await ingestDeployment(req.project, req.valid.body);
  if (!created) res.set('Idempotent-Replayed', 'true');
  res.status(created ? 201 : 200).json({ data: deployment });
}
