import { Router } from 'express';

// Every versioned API route lives under /api/v1.
// Each feature module (auth, projects, apiKeys, deployments, incidents, metrics)
// exports its own Router, and gets mounted here with apiRouter.use('/<path>', <router>).
export const apiRouter = Router();

apiRouter.get('/', (_req, res) => {
  res.json({ data: { name: 'bifrost', version: 'v1' } });
});
