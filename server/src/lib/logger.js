import pino from 'pino';
import { env } from '../config/env.js';

// Structured JSON logs in production (easy to search on any log platform),
// pretty colored logs in development, silence in tests.
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  // Never write credentials to the logs: session cookies and API keys travel in these headers.
  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  ...(env.NODE_ENV === 'development' && {
    transport: { target: 'pino-pretty', options: { colorize: true, ignore: 'pid,hostname' } },
  }),
});
