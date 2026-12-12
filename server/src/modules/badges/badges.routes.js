import {
  DORA_LEVEL_LABELS,
  badgeQuerySchema,
  doraProfile,
  projectParamsSchema,
} from '@bifrost/shared';
import { Router } from 'express';
import { AppError } from '../../lib/AppError.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { env } from '../../config/env.js';
import { getProjectMetrics } from '../metrics/metrics.service.js';
import { Project } from '../projects/project.model.js';
import { renderBadge } from './badgeSvg.js';

// The app's own level colours (the --color-level-* tokens in client/src/index.css, in sRGB),
// with dark text on them as in the app, so a README badge looks like a piece of Bifrost.
// Dark navy text on each is 6.8:1 (Low) or more.
const COLORS = {
  elite: '#71bfff',
  high: '#69d98d',
  medium: '#f9bb51',
  low: '#fd736d',
  none: '#7d8699',
};

const BADGE_DAYS = 30;
const CACHE_SECONDS = 5 * 60;

// Public, so it gets its own limit: 120 requests per IP every 15 minutes is plenty for
// README viewers (GitHub's image proxy caches the badge as well).
const badgeRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: 'Too many badge requests. Please slow down.',
  skip: () => env.NODE_ENV === 'test',
});

export const badgesRouter = Router();

/**
 * GET /api/v1/badges/:projectId/dora.svg?environment=production
 * The project's DORA level over the last 30 days as an SVG badge. No sign-in, so it only
 * works for projects whose owner switched publicBadge on; for any other id it is a 404,
 * the same as a project that does not exist, so ids cannot be probed.
 */
badgesRouter.get(
  '/:projectId/dora.svg',
  badgeRateLimiter,
  validate({ params: projectParamsSchema, query: badgeQuerySchema }),
  async (req, res) => {
    const project = await Project.findById(req.valid.params.projectId);
    if (!project?.publicBadge) throw AppError.notFound('Badge not found');

    const { metrics } = await getProjectMetrics(project, {
      days: BADGE_DAYS,
      environment: req.valid.query.environment,
    });
    // Like the dashboard's empty state: with nothing deployed in the window there is nothing
    // to rate (strictly, never deploying is "Low", but a brand-new project is not low).
    const overall = metrics.deploymentFrequency.total > 0 ? doraProfile(metrics).overall : null;

    res
      .type('image/svg+xml')
      // Badges are shown on other sites (GitHub fetches them through its image proxy), so
      // allow cross-origin use; helmet's default is same-origin only.
      .set('Cross-Origin-Resource-Policy', 'cross-origin')
      .set('Cache-Control', `public, max-age=${CACHE_SECONDS}`)
      .send(
        renderBadge({
          label: 'DORA level',
          message: overall ? DORA_LEVEL_LABELS[overall] : 'no data',
          color: COLORS[overall ?? 'none'],
        }),
      );
  },
);
