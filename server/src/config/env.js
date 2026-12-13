import { z } from 'zod';

// Every setting the server reads from the environment, validated once at boot.
// A missing or malformed value stops the process with a readable list of problems,
// instead of failing later with a confusing error deep inside a request.
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z
      .string({ error: 'MONGODB_URI is required' })
      .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://'),
    JWT_SECRET: z
      .string({ error: 'JWT_SECRET is required' })
      .min(32, 'JWT_SECRET must be at least 32 characters'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    // Secure cookies are only sent over HTTPS. On by default in production; set to "false"
    // when running the production build over plain http://localhost (docker compose).
    COOKIE_SECURE: z.enum(['true', 'false']).optional(),
    // Commit SHA of the running build. Render sets RENDER_GIT_COMMIT automatically;
    // Docker builds can pass GIT_COMMIT. Exposed by /healthz so CI can confirm a deploy.
    GIT_COMMIT: z.string().optional(),
    // In production, re-seed the shared demo at start-up when its newest deployment is older
    // than this many hours, so its "last 30 days" never empties out. 0 turns it off.
    DEMO_REFRESH_HOURS: z.coerce.number().int().min(0).default(12),
    RENDER_GIT_COMMIT: z.string().optional(),
  })
  .transform(({ GIT_COMMIT, RENDER_GIT_COMMIT, COOKIE_SECURE, ...rest }) => ({
    ...rest,
    // || rather than ??: the Docker image sets GIT_COMMIT to "" when no build arg is passed
    // (as on Render), and an empty value must fall through to RENDER_GIT_COMMIT.
    COMMIT: GIT_COMMIT || RENDER_GIT_COMMIT || 'local',
    COOKIE_SECURE: COOKIE_SECURE ? COOKIE_SECURE === 'true' : rest.NODE_ENV === 'production',
  }));

export function loadEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return Object.freeze(result.data);
}

export const env = loadEnv();
