import {
  createIncidentSchema,
  incidentParamsSchema,
  listIncidentsQuerySchema,
  updateIncidentSchema,
} from '@bifrost/shared';
import { Router } from 'express';
import { protectDemo } from '../../middleware/protectDemo.js';
import { validate } from '../../middleware/validate.js';
import { create, list, remove, show, summary, update } from './incidents.controller.js';

// Mounted at /projects/:projectId/incidents, after the project has been loaded and its
// ownership checked.
export const incidentsRouter = Router({ mergeParams: true });

const byId = validate({ params: incidentParamsSchema });

incidentsRouter.get('/', validate({ query: listIncidentsQuerySchema }), list);
incidentsRouter.post('/', validate({ body: createIncidentSchema }), create);
// Before /:incidentId, so "summary" is not read as an id.
incidentsRouter.get('/summary', summary);
incidentsRouter.get('/:incidentId', byId, show);
incidentsRouter.patch('/:incidentId', byId, validate({ body: updateIncidentSchema }), update);
incidentsRouter.delete('/:incidentId', protectDemo, byId, remove);
