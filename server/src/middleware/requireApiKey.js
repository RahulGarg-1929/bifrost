import { AppError } from '../lib/AppError.js';
import { authenticateApiKey } from '../modules/apiKeys/apiKeys.service.js';

// "bfr_" followed by 32 random bytes in base64url (43 characters).
const BEARER_KEY = /^Bearer (bfr_[A-Za-z0-9_-]{43})$/;

// Protects the CI endpoints. Instead of a session cookie, CI sends a project API key:
//   Authorization: Bearer bfr_...
// On success the key's project is available as req.project.
export async function requireApiKey(req, _res, next) {
  const match = BEARER_KEY.exec(req.get('authorization') ?? '');
  if (!match) {
    throw AppError.unauthenticated('Send a project API key as "Authorization: Bearer bfr_..."');
  }

  const { apiKey, project } = await authenticateApiKey(match[1]);
  req.apiKey = apiKey;
  req.project = project;
  next();
}
