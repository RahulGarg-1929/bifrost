import { DEMO_ACCOUNT, doraProfile } from '@bifrost/shared';
import { Router } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/AppError.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { User } from '../auth/user.model.js';
import { getProjectMetrics } from '../metrics/metrics.service.js';
import { Project } from '../projects/project.model.js';

// The front page draws its hero from the demo account's real data. The demo's data is
// generated and public (its login is in the README), so this needs no sign-in, but it only
// ever reads that one account's one project.
const SHOWCASE_SLUG = 'storefront-web';
const SHOWCASE_DAYS = 30;
const CACHE_SECONDS = 5 * 60;

const showcaseRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: 'Too many requests. Please slow down.',
  skip: () => env.NODE_ENV === 'test',
});

export const showcaseRouter = Router();

/**
 * GET /api/v1/showcase
 * The demo's Storefront Web over the last 30 days in production: its level, its five metrics,
 * and each deployment as { deployedAt, failed, isHotfix, leadSeconds, recoverySeconds },
 * oldest first. 404 until the demo is seeded.
 */
showcaseRouter.get('/', showcaseRateLimiter, async (_req, res) => {
  const owner = await User.findOne({ email: DEMO_ACCOUNT.email }).select('_id');
  const project = owner && (await Project.findOne({ ownerId: owner._id, slug: SHOWCASE_SLUG }));
  if (!project) throw AppError.notFound('The demo has not been set up');

  const { metrics, timeline, environment } = await getProjectMetrics(project, {
    days: SHOWCASE_DAYS,
  });
  const total = metrics.deploymentFrequency.total;

  res.set('Cache-Control', `public, max-age=${CACHE_SECONDS}`).json({
    data: {
      name: project.name,
      slug: project.slug,
      environment,
      days: SHOWCASE_DAYS,
      level: total > 0 ? doraProfile(metrics).overall : null,
      failed: metrics.changeFailRate.failed,
      total,
      metrics,
      deployments: timeline.map((d) => ({
        deployedAt: d.deployedAt,
        failed: d.failed,
        isHotfix: d.isHotfix,
        leadSeconds: d.leadSeconds,
        recoverySeconds: d.recoverySeconds,
      })),
    },
  });
});
