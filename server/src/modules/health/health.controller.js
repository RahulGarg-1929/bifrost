import { env } from '../../config/env.js';
import { pingDatabase } from '../../db/connect.js';
import { AppError } from '../../lib/AppError.js';

// Liveness: is the process up? Never touches the database, so a slow DB
// does not make the platform restart a healthy process.
export function liveness(_req, res) {
  res.json({
    status: 'ok',
    commit: env.COMMIT,
    uptimeSeconds: Math.round(process.uptime()),
  });
}

// Readiness: can this instance serve real traffic right now?
// CI polls this after a deploy and checks `commit` to confirm the new build is live.
export async function readiness(_req, res) {
  try {
    await pingDatabase();
  } catch {
    throw AppError.serviceUnavailable('Database is not reachable');
  }
  res.json({ status: 'ready', commit: env.COMMIT });
}
