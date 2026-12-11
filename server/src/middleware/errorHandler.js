import { ERROR_CODES } from '@bifrost/shared';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../lib/AppError.js';

// Turns errors we expect (ours and well-known library errors) into an AppError.
// Returns null for anything unexpected, which then becomes a generic 500.
function toAppError(err) {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return AppError.badRequest(
      'Invalid request',
      err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return AppError.badRequest(
      'Invalid data',
      Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
    );
  }

  if (err instanceof mongoose.Error.CastError) {
    return AppError.badRequest(`Invalid value for ${err.path}`);
  }

  // Unique index violation from MongoDB, e.g. an email that is already registered.
  if (err?.code === 11000) {
    return AppError.conflict(
      'Resource already exists',
      Object.keys(err.keyValue ?? {}).map((path) => ({ path, message: 'Already exists' })),
    );
  }

  // Errors raised by express.json() while reading the body.
  if (err?.type === 'entity.parse.failed') {
    return AppError.badRequest('Request body is not valid JSON');
  }
  if (err?.type === 'entity.too.large') {
    return new AppError(413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body is too large');
  }

  return null;
}

// Express recognizes an error handler by its four arguments, so `next` must stay.
// Express 5 also routes rejected promises from async handlers here automatically.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const known = toAppError(err);

  if (!known) {
    // Unexpected: log everything, tell the client nothing internal.
    req.log?.error({ err }, 'Unhandled error');
  }

  const status = known?.status ?? 500;

  res.status(status).json({
    error: {
      code: known?.code ?? ERROR_CODES.INTERNAL,
      message: known?.message ?? 'Something went wrong. Please try again.',
      ...(known?.details && { details: known.details }),
      requestId: req.id,
      // Stack traces help while developing, and never leave a development machine.
      ...(!known && env.NODE_ENV === 'development' && { stack: err?.stack }),
    },
  });
}
