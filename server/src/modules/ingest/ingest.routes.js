import { ingestDeploymentSchema } from '@bifrost/shared';
import { Router } from 'express';
import { ingestRateLimiter } from '../../middleware/rateLimit.js';
import { requireApiKey } from '../../middleware/requireApiKey.js';
import { validate } from '../../middleware/validate.js';
import { ingestDeploymentHandler } from './ingest.controller.js';

// Endpoints for machines (CI pipelines). They authenticate with a project API key,
// never a session cookie, and the key decides which project the data belongs to.
export const ingestRouter = Router();

ingestRouter.use(requireApiKey, ingestRateLimiter);

ingestRouter.post(
  '/deployments',
  validate({ body: ingestDeploymentSchema }),
  ingestDeploymentHandler,
);
