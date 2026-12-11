import { ERROR_CODES } from '@bifrost/shared';

// The one error type the app throws on purpose. Services throw it,
// the central error handler turns it into the standard JSON error response.
// Anything that is not an AppError (or a known library error) becomes a 500.
export class AppError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} code machine-readable code from ERROR_CODES
   * @param {string} message human-readable message, safe to show to the user
   * @param {Array<{ path?: string, message: string }>} [details] field-level problems
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = 'Invalid request', details) {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }

  static unauthenticated(message = 'Authentication required') {
    return new AppError(401, ERROR_CODES.UNAUTHENTICATED, message);
  }

  static forbidden(message = 'You do not have access to this resource') {
    return new AppError(403, ERROR_CODES.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, ERROR_CODES.NOT_FOUND, message);
  }

  static conflict(message = 'Resource already exists', details) {
    return new AppError(409, ERROR_CODES.CONFLICT, message, details);
  }

  static serviceUnavailable(message = 'Service temporarily unavailable') {
    return new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, message);
  }
}
