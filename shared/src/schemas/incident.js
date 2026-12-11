import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../constants.js';
import { objectIdSchema, paginationQuerySchema } from './common.js';
import { isoDateTimeSchema } from './deployment.js';

const title = z.string().trim().min(1, 'Title is required').max(120, 'Title is too long');

const description = z.string().trim().max(2000, 'Description must be at most 2000 characters');

const environment = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Environment is required')
  .max(30, 'Environment name is too long');

// There is no "status" field to send. An incident is open until it has a resolvedAt, so the
// two can never disagree. Send resolvedAt to resolve it, and null to reopen it.
export const createIncidentSchema = z.strictObject({
  title,
  severity: z.enum(INCIDENT_SEVERITIES),
  environment,
  description: description.optional(),
  // When users were first affected. Defaults to now.
  startedAt: isoDateTimeSchema.optional(),
  // Set when recording an incident that is already over.
  resolvedAt: isoDateTimeSchema.optional(),
  // The deployment that caused it, if known. Feeds change fail rate and recovery time.
  causedByDeploymentId: objectIdSchema.optional(),
});

export const updateIncidentSchema = z
  .strictObject({
    title: title.optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    environment: environment.optional(),
    description: description.nullable().optional(),
    startedAt: isoDateTimeSchema.optional(),
    resolvedAt: isoDateTimeSchema.nullable().optional(),
    causedByDeploymentId: objectIdSchema.nullable().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to update');

export const incidentParamsSchema = z.object({ incidentId: objectIdSchema });

export const listIncidentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  environment: environment.optional(),
});
