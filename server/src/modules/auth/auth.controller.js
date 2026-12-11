import { authenticate, registerUser } from './auth.service.js';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from './session.js';

function startSession(res, user) {
  res.cookie(SESSION_COOKIE, createSessionToken(user.id), sessionCookieOptions());
}

export async function register(req, res) {
  const user = await registerUser(req.valid.body);
  startSession(res, user);
  res.status(201).json({ data: user });
}

export async function login(req, res) {
  const user = await authenticate(req.valid.body);
  startSession(res, user);
  res.json({ data: user });
}

export function logout(_req, res) {
  // Same options as when the cookie was set, so the browser matches and deletes it.
  // maxAge is left out: clearCookie sets its own expiry in the past.
  const { maxAge, ...options } = sessionCookieOptions();
  res.clearCookie(SESSION_COOKIE, options);
  res.status(204).end();
}

export function me(req, res) {
  res.json({ data: req.user });
}
