import { metricsQuerySchema } from '@bifrost/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { getProjectMetrics } from './metrics.service.js';

// Mounted at /projects/:projectId/metrics, after the project has been loaded and its
// ownership checked.
export const metricsRouter = Router({ mergeParams: true });

metricsRouter.get('/', validate({ query: metricsQuerySchema }), async (req, res) => {
  res.json({ data: await getProjectMetrics(req.project, req.valid.query) });
});
