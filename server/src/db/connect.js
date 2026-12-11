import mongoose from 'mongoose';
import { logger } from '../lib/logger.js';

// Note on query injection: every request is parsed by a Zod schema before it reaches
// a query, so a value like { "$gt": "" } is rejected as "expected string" at the edge.
// That is why Mongoose's global sanitizeFilter option is not enabled here: it would
// also neutralize our own $gte/$lt filters unless each one is wrapped in mongoose.trusted().

export async function connectDatabase(uri, options = {}) {
  // Fail within 5 seconds if MongoDB is unreachable, instead of hanging on boot.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options });
  logger.info({ db: mongoose.connection.name }, 'MongoDB connected');
}

// Mongoose builds indexes in the background after connecting, so for a short while on a new
// database they do not exist yet. Unique indexes are what make sign-ups and CI retries safe
// (one account per email, one deployment per externalId), so we wait for every model's indexes
// before serving any traffic. If an index cannot be built, the server refuses to start.
export async function ensureIndexes() {
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}

// Used by /readyz: a real round trip to the database, not just a cached flag.
export async function pingDatabase() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('MongoDB is not connected');
  }
  await mongoose.connection.db.admin().ping();
}
