import { createHash, randomBytes } from 'node:crypto';
import { AppError } from '../../lib/AppError.js';
import { Project } from '../projects/project.model.js';
import { ApiKey } from './apiKey.model.js';

export const API_KEY_PREFIX = 'bfr_';
const PREFIX_LENGTH = 12;

// SHA-256, not bcrypt. bcrypt exists to slow down guessing of weak, human-chosen passwords.
// These keys are 32 random bytes (256 bits), so guessing is hopeless anyway, and a plain hash
// with no salt lets us find the key with one indexed lookup instead of comparing every key.
export function hashApiKey(key) {
  return createHash('sha256').update(key).digest('hex');
}

export function generateApiKey() {
  const key = API_KEY_PREFIX + randomBytes(32).toString('base64url');
  return { key, prefix: key.slice(0, PREFIX_LENGTH), keyHash: hashApiKey(key) };
}

export async function createApiKey(project, userId, { name }) {
  const { key, prefix, keyHash } = generateApiKey();
  const apiKey = await ApiKey.create({
    projectId: project._id,
    name,
    prefix,
    keyHash,
    createdBy: userId,
  });
  return { apiKey, key };
}

export async function listApiKeys(project) {
  return ApiKey.find({ projectId: project._id }).sort({ createdAt: -1 });
}

// Revoking keeps the record (for the audit trail) and is safe to repeat:
// revoking an already revoked key keeps the original revokedAt.
export async function revokeApiKey(project, keyId) {
  const apiKey = await ApiKey.findOne({ _id: keyId, projectId: project._id });
  if (!apiKey) throw AppError.notFound('API key not found');

  if (!apiKey.revokedAt) {
    apiKey.revokedAt = new Date();
    await apiKey.save();
  }
  return apiKey;
}

// Used by CI requests. Returns the key and its project, or throws 401.
export async function authenticateApiKey(key) {
  const invalid = () => AppError.unauthenticated('Invalid or revoked API key');

  const apiKey = await ApiKey.findOne({ keyHash: hashApiKey(key), revokedAt: null });
  if (!apiKey) throw invalid();

  const project = await Project.findById(apiKey.projectId);
  if (!project) throw invalid();

  await ApiKey.updateOne({ _id: apiKey._id }, { $set: { lastUsedAt: new Date() } });
  return { apiKey, project };
}
