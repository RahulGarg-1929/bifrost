import { Router } from 'express';
import { liveness, readiness } from './health.controller.js';

export const healthRouter = Router();

healthRouter.get('/healthz', liveness);
healthRouter.get('/readyz', readiness);
