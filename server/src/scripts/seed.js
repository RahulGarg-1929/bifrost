// Creates or rebuilds the demo account:  npm run seed
// Reads MONGODB_URI (and the other settings) from the environment or ../.env.
import { DEMO_ACCOUNT } from '@bifrost/shared';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../db/connect.js';
import { seedDemo } from '../demo/seedDemo.js';
import { logger } from '../lib/logger.js';

try {
  await connectDatabase(env.MONGODB_URI);
  const result = await seedDemo();

  for (const project of result.projects) {
    logger.info(project, 'Seeded demo project');
  }
  logger.info(`Demo account ready: ${DEMO_ACCOUNT.email} / ${DEMO_ACCOUNT.password}`);
} catch (err) {
  logger.fatal({ err }, 'Seeding failed');
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
