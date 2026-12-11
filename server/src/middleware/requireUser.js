import { AppError } from '../lib/AppError.js';
import { findSessionUser } from '../modules/auth/auth.service.js';
import { readSessionToken, SESSION_COOKIE } from '../modules/auth/session.js';

// Protects a route: only requests with a valid session cookie get through,
// and the signed-in user is available to the controller as req.user.
export async function requireUser(req, _res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) {
    throw AppError.unauthenticated();
  }

  req.user = await findSessionUser(readSessionToken(token));
  next();
}
