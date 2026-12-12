import { createProjectSchema, projectParamsSchema, updateProjectSchema } from '@bifrost/shared';
import { Router } from 'express';
import { protectDemo } from '../../middleware/protectDemo.js';
import { requireUser } from '../../middleware/requireUser.js';
import { validate } from '../../middleware/validate.js';
import { apiKeysRouter } from '../apiKeys/apiKeys.routes.js';
import { deploymentsRouter } from '../deployments/deployments.routes.js';
import { incidentsRouter } from '../incidents/incidents.routes.js';
import { metricsRouter } from '../metrics/metrics.routes.js';
import { create, list, overview, remove, show, update } from './projects.controller.js';
import { loadProject } from './loadProject.js';

export const projectsRouter = Router();

// Every project route needs a signed-in user.
projectsRouter.use(requireUser);

projectsRouter.get('/', list);
// Before /:projectId, so "overview" is never read as a project id.
projectsRouter.get('/overview', overview);
projectsRouter.post('/', validate({ body: createProjectSchema }), create);

// Routes for one project. mergeParams lets this router (and the ones nested inside it)
// see :projectId from the parent path.
const projectRouter = Router({ mergeParams: true });
projectRouter.get('/', show);
projectRouter.patch('/', protectDemo, validate({ body: updateProjectSchema }), update);
projectRouter.delete('/', protectDemo, remove);
projectRouter.use('/api-keys', apiKeysRouter);
projectRouter.use('/deployments', deploymentsRouter);
projectRouter.use('/incidents', incidentsRouter);
projectRouter.use('/metrics', metricsRouter);

projectsRouter.use(
  '/:projectId',
  validate({ params: projectParamsSchema }),
  loadProject,
  projectRouter,
);
