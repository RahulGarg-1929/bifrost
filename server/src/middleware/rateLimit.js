import { ERROR_CODES } from '@bifrost/shared';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../lib/AppError.js';

// Counts requests per client IP in memory. Fine for one instance; several instances
// would need a shared store such as Redis (listed under known limitations).
export function createRateLimiter({ windowMs, limit, message, skip }) {
  return rateLimit({
    windowMs,
    limit,
    skip,
    standardHeaders: 'draft-8', // tells clients their remaining quota via RateLimit headers
    legacyHeaders: false,
    // Hand off to the central error handler so a 429 has the usual error shape.
    handler: (_req, _res, next) => next(new AppError(429, ERROR_CODES.RATE_LIMITED, message)),
  });
}

// Slows down password guessing: 20 sign-in or sign-up attempts per IP every 15 minutes.
// Skipped in tests, where every request comes from the same address.
export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many attempts. Please wait a few minutes and try again.',
  skip: () => env.NODE_ENV === 'test',
});
