import { z } from 'zod';
import { DEPLOYMENT_STATUSES } from '../constants.js';
import { objectIdSchema, paginationQuerySchema } from './common.js';

// Clocks on CI runners drift a little, so allow "now" to be a few minutes ahead.
const CLOCK_SKEW_MS = 5 * 60 * 1000;

// ISO 8601 with a time and a zone, e.g. "2026-12-12T10:30:00Z" or "...+05:30".
// A bare date or "12/12/2026" is ambiguous about the time zone, so it is rejected.
export const isoDateTimeSchema = z.iso
  .datetime({
    offset: true,
    error: 'Use an ISO 8601 date-time with a time zone, e.g. 2026-12-12T10:30:00Z',
  })
  .transform((value) => new Date(value));

const environment = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Environment is required')
  .max(30, 'Environment name is too long');

const commitSha = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{7,40}$/, 'Must be a commit SHA (7 to 40 hex characters)');

const externalId = z
  .string()
  .trim()
  .min(1, 'externalId is required')
  .max(200, 'externalId is too long');

const deploymentFields = {
  environment,
  status: z.enum(DEPLOYMENT_STATUSES),
  commitSha: commitSha.optional(),
  // Branch or tag that was deployed.
  ref: z.string().trim().min(1).max(200, 'ref is too long').optional(),
  // Link back to the CI run or release.
  url: z.url({ protocol: /^https?$/, error: 'Enter a valid http(s) URL' }).optional(),
  // When the change was committed. Needed for change lead time.
  committedAt: isoDateTimeSchema.optional(),
  // When it reached the environment. The server uses "now" when it is missing.
  deployedAt: isoDateTimeSchema.optional(),
  // An unplanned deployment made to fix a problem in production. Counts towards rework rate.
  isHotfix: z.boolean().default(false),
};

// Zod 4 still runs an object's cross-field checks when one of its fields failed a format
// check, and hands them that field's raw input. So compare only values that really became
// Dates; a field that failed already has its own error.
const isDate = (value) => value instanceof Date;

// Checks that need more than one field: a deployment cannot happen in the future,
// and its commit cannot come after it.
function checkTimeline(deployment, ctx) {
  const deployedAt = deployment.deployedAt === undefined ? new Date() : deployment.deployedAt;
  if (!isDate(deployedAt)) return;

  if (deployedAt.getTime() > Date.now() + CLOCK_SKEW_MS) {
    ctx.addIssue({ code: 'custom', path: ['deployedAt'], message: 'Cannot be in the future' });
  }
  if (isDate(deployment.committedAt) && deployment.committedAt > deployedAt) {
    ctx.addIssue({
      code: 'custom',
      path: ['committedAt'],
      message: 'Must not be after the deployment time',
    });
  }
}

// Sent by CI with a project API key. externalId is required: it is what makes retries safe.
// Use something unique per pipeline run, e.g. "gh-<run_id>-<run_attempt>".
export const ingestDeploymentSchema = z
  .strictObject({ externalId, ...deploymentFields })
  .superRefine(checkTimeline);

// Recorded by hand from the UI. externalId is optional here.
export const createDeploymentSchema = z
  .strictObject({ externalId: externalId.optional(), ...deploymentFields })
  .superRefine(checkTimeline);

// After the fact, a deployment can be marked as rolled back or as a hotfix.
// The facts CI reported (commit, times, environment) are not editable.
export const updateDeploymentSchema = z
  .strictObject({
    status: z.enum(DEPLOYMENT_STATUSES).optional(),
    isHotfix: z.boolean().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to update');

export const deploymentParamsSchema = z.object({ deploymentId: objectIdSchema });

export const listDeploymentsQuerySchema = paginationQuerySchema
  .extend({
    environment: environment.optional(),
    status: z.enum(DEPLOYMENT_STATUSES).optional(),
    from: isoDateTimeSchema.optional(),
    to: isoDateTimeSchema.optional(),
  })
  .refine((q) => !isDate(q.from) || !isDate(q.to) || q.from <= q.to, {
    path: ['from'],
    error: '"from" must be before "to"',
  });
