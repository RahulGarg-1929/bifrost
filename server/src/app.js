import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { healthRouter } from './modules/health/health.routes.js';
import { apiRouter } from './routes.js';

const CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

// Builds the Express app without starting it, so tests can drive it with Supertest.
// The order of middleware below is deliberate: read it top to bottom as the life of a request.
// `clientDist` is the built React app to serve; only production serves it by default, and
// tests pass a folder of their own.
export function createApp({
  clientDist = env.NODE_ENV === 'production' ? CLIENT_DIST : null,
} = {}) {
  const app = express();

  // Render (like most hosts) runs a proxy in front of the app. Trusting one hop makes
  // req.ip, req.secure and Secure cookies behave as if the client connected directly.
  app.set('trust proxy', 1);

  // 1. Security headers (and removes X-Powered-By).
  app.use(helmet());

  // 2. A request id plus one structured log line per request.
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/healthz' },
      // Log what helps debugging, not every header (and never cookies or API keys).
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );

  // 3. Body and cookie parsing, with a size limit so one request cannot exhaust memory.
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // 4. Routes: health checks at the root, everything else versioned under /api/v1.
  app.use(healthRouter);
  app.use('/api/v1', apiRouter);

  // Unknown /api paths get a JSON 404 instead of falling through to the React app.
  app.use('/api', notFound);

  // 5. In production the same service serves the built React app (one origin: no CORS,
  //    first-party cookies). In development Vite serves the client and proxies /api here.
  if (clientDist) {
    serveClient(app, clientDist);
  }

  // 6. Anything left is a 404, and every error ends in the central handler.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

function serveClient(app, clientDist) {
  if (!existsSync(clientDist)) {
    logger.warn({ path: clientDist }, 'Client build not found; serving the API only');
    return;
  }

  // Vite puts a hash of each file's content in its name (index-BZt6jJnn.js), so a file
  // under /assets never changes: browsers may keep it for a year without asking again.
  app.use(
    '/assets',
    express.static(path.join(clientDist, 'assets'), {
      immutable: true,
      maxAge: ONE_YEAR_SECONDS * 1000,
    }),
  );
  // A missing asset (an old tab asking for a file from a previous deploy) is a 404, not
  // index.html: HTML served as JavaScript only produces a confusing syntax error.
  app.use('/assets', notFound);
  // Everything else (index.html, favicon, images) keeps its name across deploys, so the
  // browser checks back each time (cheap: an ETag match answers 304 with no body).
  const revalidate = (res) => res.setHeader('Cache-Control', 'no-cache');
  app.use(express.static(clientDist, { setHeaders: revalidate }));
  // Client-side routing: any other GET returns index.html and React Router takes over.
  // '/{*splat}' is the Express 5 syntax for "every path".
  app.get('/{*splat}', (_req, res) => {
    revalidate(res);
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}
