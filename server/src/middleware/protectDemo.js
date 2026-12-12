import { DEMO_ACCOUNT } from '@bifrost/shared';
import { AppError } from '../lib/AppError.js';

// The demo account is shared by everyone who clicks "Explore the live demo". Visitors can
// add things (a deployment, an incident, a key), but deleting or renaming would spoil the
// demo for the next person until the database is seeded again, so those routes refuse.
// Runs after requireUser, so req.user is set.
export function protectDemo(req, _res, next) {
  if (req.user.email === DEMO_ACCOUNT.email) {
    throw AppError.forbidden(
      'The shared demo account cannot delete or rename anything, so it stays the same for the next visitor. Create your own account to try this.',
    );
  }
  next();
}
