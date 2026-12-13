import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const base = {
  MONGODB_URI: 'mongodb://localhost:27017/bifrost',
  JWT_SECRET: 'x'.repeat(32),
};

describe('loadEnv', () => {
  it('applies defaults', () => {
    expect(loadEnv(base)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      COMMIT: 'local',
      COOKIE_SECURE: false,
      DEMO_REFRESH_HOURS: 12,
    });
  });

  it('turns the demo refresh off with 0 and refuses a negative value', () => {
    expect(loadEnv({ ...base, DEMO_REFRESH_HOURS: '0' }).DEMO_REFRESH_HOURS).toBe(0);
    expect(() => loadEnv({ ...base, DEMO_REFRESH_HOURS: '-1' })).toThrow(/DEMO_REFRESH_HOURS/);
  });

  it('lists every problem in one error', () => {
    expect(() => loadEnv({ JWT_SECRET: 'short' })).toThrow(/MONGODB_URI[\s\S]*JWT_SECRET/);
  });

  describe('COMMIT', () => {
    it('prefers GIT_COMMIT from the Docker build', () => {
      expect(loadEnv({ ...base, GIT_COMMIT: 'abc', RENDER_GIT_COMMIT: 'def' }).COMMIT).toBe('abc');
    });

    // Regression: the Docker image sets GIT_COMMIT to "" when no build arg is passed.
    it('falls back to RENDER_GIT_COMMIT when GIT_COMMIT is empty', () => {
      expect(loadEnv({ ...base, GIT_COMMIT: '', RENDER_GIT_COMMIT: 'def' }).COMMIT).toBe('def');
    });
  });

  it('uses secure cookies in production unless told otherwise', () => {
    expect(loadEnv({ ...base, NODE_ENV: 'production' }).COOKIE_SECURE).toBe(true);
    expect(loadEnv({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' }).COOKIE_SECURE).toBe(
      false,
    );
  });
});
