import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { inject } from 'vitest';

export const mongoUri = inject('mongoUri');

// A database name unique to this test file.
const dbName = `bifrost-test-${randomUUID()}`;

export async function connectTestDb() {
  await mongoose.connect(mongoUri, { dbName });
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
