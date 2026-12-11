import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/AppError.js';

export const SESSION_COOKIE = 'bifrost_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// The session is a signed JWT in an httpOnly cookie:
// - httpOnly: page scripts cannot read it, so an XSS bug cannot steal the session
// - sameSite=lax: the browser does not send it on cross-site POSTs (CSRF protection)
// - secure: only sent over HTTPS in production
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS * 1000,
  };
}

export function createSessionToken(userId) {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: String(userId),
    expiresIn: SESSION_TTL_SECONDS,
    algorithm: 'HS256',
  });
}

// Returns the user id inside a valid token. Pinning the algorithm stops a forged token
// from choosing a weaker one (for example "none").
export function readSessionToken(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
  } catch {
    throw AppError.unauthenticated('Your session has expired. Please log in again.');
  }
}
