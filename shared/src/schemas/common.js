import { z } from 'zod';

// A MongoDB ObjectId as it arrives in a URL: 24 hex characters.
// Checking this at the edge turns a bad id into a clean 400
// instead of a Mongoose CastError deep inside a query.
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

// ?page=2&limit=20 arrives as strings, so coerce before validating.
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
