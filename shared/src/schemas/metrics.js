import { z } from 'zod';
import { METRIC_WINDOWS } from '../constants.js';

export const metricsQuerySchema = z.object({
  // Length of the window in days. Only the windows the dashboard offers are allowed.
  days: z.coerce
    .number()
    .int()
    .refine((days) => METRIC_WINDOWS.includes(days), `Choose one of: ${METRIC_WINDOWS.join(', ')}`)
    .default(METRIC_WINDOWS[0]),
  // Defaults to "production" when the project has it, otherwise its last environment.
  environment: z.string().trim().toLowerCase().min(1).max(30).optional(),
});

// The public badge: always the last 30 days, so only the environment can be chosen.
export const badgeQuerySchema = metricsQuerySchema.pick({ environment: true });
