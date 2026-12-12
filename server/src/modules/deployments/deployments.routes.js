import {
  createDeploymentSchema,
  deploymentParamsSchema,
  listDeploymentsQuerySchema,
  updateDeploymentSchema,
} from '@bifrost/shared';
import { Router } from 'express';
import { protectDemo } from '../../middleware/protectDemo.js';
import { validate } from '../../middleware/validate.js';
import { create, list, remove, show, story, update } from './deployments.controller.js';

// Mounted at /projects/:projectId/deployments, after the project has been loaded and its
// ownership checked. CI does not use these routes; it uses /ingest/deployments.
export const deploymentsRouter = Router({ mergeParams: true });

const byId = validate({ params: deploymentParamsSchema });

deploymentsRouter.get('/', validate({ query: listDeploymentsQuerySchema }), list);
deploymentsRouter.post('/', validate({ body: createDeploymentSchema }), create);
deploymentsRouter.get('/:deploymentId', byId, show);
deploymentsRouter.get('/:deploymentId/story', byId, story);
deploymentsRouter.patch('/:deploymentId', byId, validate({ body: updateDeploymentSchema }), update);
deploymentsRouter.delete('/:deploymentId', protectDemo, byId, remove);
