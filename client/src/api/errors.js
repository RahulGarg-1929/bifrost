// Helpers for turning an ApiError into what a form or page needs to show.

/**
 * Field-level messages from a 400 or 409, keyed by field name, for showing under inputs:
 * { email: 'Enter a valid email address' }. Only the first message per field is kept.
 */
export function fieldErrors(error) {
  const byField = {};
  for (const { path, message } of error?.details ?? []) {
    if (path && !(path in byField)) byField[path] = message;
  }
  return byField;
}

/** True when the request failed because nobody is signed in (or the session expired). */
export function isUnauthenticated(error) {
  return error?.status === 401;
}
