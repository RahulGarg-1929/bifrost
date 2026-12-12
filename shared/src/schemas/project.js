import { z } from 'zod';
import { DEFAULT_ENVIRONMENTS } from '../constants.js';
import { objectIdSchema } from './common.js';

// Lowercase words joined by single hyphens: "checkout-api", "web2".
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MESSAGE = 'Use lowercase letters, numbers and single hyphens';

const name = z.string().trim().min(1, 'Name is required').max(80, 'Name is too long');

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters')
  .max(50, 'Slug must be at most 50 characters')
  .regex(SLUG_PATTERN, SLUG_MESSAGE);

const description = z.string().trim().max(500, 'Description must be at most 500 characters');

// Only http(s) links, so a stored repo URL can never become a javascript: link in the UI.
const repoUrl = z.url({ protocol: /^https?$/, error: 'Enter a valid http(s) URL' });

const environmentName = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Environment name is required')
  .max(30, 'Environment name is too long')
  .regex(SLUG_PATTERN, SLUG_MESSAGE);

const environments = z
  .array(environmentName)
  .min(1, 'Add at least one environment')
  .max(10, 'A project can have at most 10 environments')
  .refine((list) => new Set(list).size === list.length, 'Environment names must be unique');

export const createProjectSchema = z.strictObject({
  name,
  // Optional: the server derives one from the name when it is missing.
  slug: slugSchema.optional(),
  description: description.optional(),
  repoUrl: repoUrl.optional(),
  environments: environments.default(() => [...DEFAULT_ENVIRONMENTS]),
});

// Written out on purpose instead of createProjectSchema.partial(): in Zod 4 a default still
// applies inside .partial(), so a PATCH that only renames a project would silently reset
// its environments. null clears an optional field.
export const updateProjectSchema = z
  .strictObject({
    name: name.optional(),
    slug: slugSchema.optional(),
    description: description.nullable().optional(),
    repoUrl: repoUrl.nullable().optional(),
    environments: environments.optional(),
    // Opt-in: lets anyone with the link see this project's DORA level as an SVG badge.
    publicBadge: z.boolean().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to update');

export const projectParamsSchema = z.object({ projectId: objectIdSchema });
