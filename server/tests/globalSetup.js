import { MongoMemoryServer } from 'mongodb-memory-server';

// One real MongoDB (in memory) for the whole test run; starting one per file is slow.
// Each test file connects to its own database on it, so files never see each other's data.
// The MongoDB version is pinned in server/package.json (config.mongodbMemoryServer) to match Atlas.
export default async function setup({ provide }) {
  const mongod = await MongoMemoryServer.create();
  provide('mongoUri', mongod.getUri());

  return async function teardown() {
    await mongod.stop();
  };
}
