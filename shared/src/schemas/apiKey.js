import { z } from 'zod';
import { objectIdSchema } from './common.js';

export const createApiKeySchema = z.strictObject({
  // A label so people can tell keys apart, e.g. "GitHub Actions".
  name: z.string().trim().min(1, 'Name is required').max(60, 'Name is too long'),
});

export const apiKeyParamsSchema = z.object({ keyId: objectIdSchema });
