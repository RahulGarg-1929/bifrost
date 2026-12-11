import { afterAll, afterEach, beforeAll } from 'vitest';
import { clearTestDb, connectTestDb, dropTestDb, mongoUri } from './helpers/db.js';

// src/config/env.js validates MONGODB_URI when the app is first imported by a test file,
// which happens after this setup file runs.
process.env.MONGODB_URI = mongoUri;

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(dropTestDb);
