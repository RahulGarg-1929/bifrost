import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/AppError.js';
import { User } from './user.model.js';

// bcrypt is slow on purpose: cost 12 makes each guess expensive for an attacker.
// Tests use the minimum cost so the suite stays fast.
const BCRYPT_COST = env.NODE_ENV === 'test' ? 4 : 12;

// When the email is unknown we still compare against this hash, so "no such user" takes
// as long as "wrong password" and response times do not reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  try {
    return await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err?.code === 11000) {
      throw AppError.conflict('An account with this email already exists', [
        { path: 'email', message: 'Already registered' },
      ]);
    }
    throw err;
  }
}

export async function authenticate({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  // One message for both cases, so the API does not confirm which emails are registered.
  if (!user || !passwordMatches) {
    throw AppError.unauthenticated('Invalid email or password');
  }
  return user;
}

export async function findSessionUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw AppError.unauthenticated('Your session is no longer valid. Please log in again.');
  }
  return user;
}
