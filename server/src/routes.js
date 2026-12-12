import { Router } from 'express';
import { authRouter } from './modules/auth/auth.routes.js';
import { badgesRouter } from './modules/badges/badges.routes.js';
import { ingestRouter } from './modules/ingest/ingest.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';
import { showcaseRouter } from './modules/showcase/showcase.routes.js';

// Every versioned API route lives under /api/v1.
// Each feature module exports its own Router and is mounted here.
export const apiRouter = Router();

apiRouter.get('/', (_req, res) => {
  res.json({ data: { name: 'bifrost', version: 'v1' } });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/projects', projectsRouter);
apiRouter.use('/ingest', ingestRouter);
apiRouter.use('/badges', badgesRouter);
apiRouter.use('/showcase', showcaseRouter);
