import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { inject } from 'vitest';

export const mongoUri = inject('mongoUri');

// A database name unique to this test file.
const dbName = `bifrost-test-${randomUUID()}`;

// Waits for indexes like the real server does. Without this, the first tests in a file can run
// before a unique index exists, and a duplicate slips through (this made CI flaky once).
export async function connectTestDb() {
  await mongoose.connect(mongoUri, { dbName });
  // Imported here rather than at the top: app code checks the environment when it loads,
  // and setup.js only sets MONGODB_URI after this helper has been imported.
  const { ensureIndexes } = await import('../../src/db/connect.js');
  await ensureIndexes();
}

// Empties every collection but keeps it, so unique indexes stay in place between tests.
export async function clearTestDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function dropTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
