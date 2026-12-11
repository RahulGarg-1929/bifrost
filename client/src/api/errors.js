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

/**
 * The same { field: message } shape from a failed Zod parse in the browser, so a form can
 * check its input with the shared schema before sending it and show both kinds of error
 * the same way.
 */
export function validationErrors(zodError) {
  const byField = {};
  for (const issue of zodError?.issues ?? []) {
    const path = issue.path.join('.');
    if (path && !(path in byField)) byField[path] = issue.message;
  }
  return byField;
}

/**
 * The message for a list field, whose errors may be reported on the list ("environments")
 * or on one item ("environments.1").
 */
export function listFieldError(errors, field) {
  if (errors[field]) return errors[field];
  const itemKey = Object.keys(errors).find((key) => key.startsWith(`${field}.`));
  return itemKey ? errors[itemKey] : undefined;
}

/** True when the request failed because nobody is signed in (or the session expired). */
export function isUnauthenticated(error) {
  return error?.status === 401;
}
