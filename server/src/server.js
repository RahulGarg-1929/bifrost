import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase, ensureIndexes } from './db/connect.js';
import { refreshDemoIfStale } from './demo/seedDemo.js';
import { logger } from './lib/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main() {
  await connectDatabase(env.MONGODB_URI);
  await ensureIndexes();
  if (env.NODE_ENV === 'production' && env.DEMO_REFRESH_HOURS > 0) await keepDemoFresh();

  const server = createApp().listen(env.PORT, () => {
    logger.info({ port: env.PORT, commit: env.COMMIT, env: env.NODE_ENV }, 'Bifrost API listening');
  });

  server.on('error', (err) => {
    logger.fatal({ err }, 'HTTP server error');
    process.exit(1);
  });

  // Graceful shutdown. Hosts such as Render send SIGTERM before replacing an instance on
  // every deploy: stop accepting new connections, let in-flight requests finish, then close
  // the database connection. A timer forces an exit if something hangs.
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down');

    setTimeout(() => {
      logger.error('Shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    server.close(async (err) => {
      await disconnectDatabase();
      process.exit(err ? 1 : 0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// Render's free instance sleeps when idle and starts again on the next visit, so start-up is
// the natural moment to roll the demo forward. A failure only costs freshness: log and go on.
async function keepDemoFresh() {
  try {
    const result = await refreshDemoIfStale({ maxAgeHours: env.DEMO_REFRESH_HOURS });
    if (result.refreshed) logger.info(result, 'Demo data was stale; re-seeded it');
  } catch (err) {
    logger.warn({ err }, 'Could not refresh the demo data');
  }
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
