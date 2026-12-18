import './loadDotEnv.js';
import { z } from 'zod';

/**
 * Environment schema. Every runtime setting is read from here so the rest of
 * the code never touches `process.env` directly and bad config fails fast at boot.
 */
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined)),
    CORS_ORIGIN: z
      .string()
      .optional()
      .transform((v) =>
        v
          ? v
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      ),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
    RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(300),
    ORDER_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(20),
    /** Sign-in / sign-up attempts per minute per IP (brute-force protection). */
    AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(10),
    /**
     * Number of reverse proxies in front of the app, used to find the real client
     * IP for rate limiting. 1 = one load balancer (e.g. Render); 2 = a CDN proxy in
     * front of it (e.g. Vercel rewrites → Render).
     */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
    /** Directory of the built React app to serve (production single-origin deploy). */
    WEB_DIST_DIR: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    // The embedded database is for local development only; production must use a real cluster.
    if (env.NODE_ENV === 'production' && !env.MONGODB_URI) {
      ctx.addIssue({
        code: 'custom',
        path: ['MONGODB_URI'],
        message: 'is required in production (e.g. a MongoDB Atlas connection string)',
      });
    }
  });

/**
 * Parse and validate environment variables.
 * @param {NodeJS.ProcessEnv} source
 */
export function loadEnv(source = process.env) {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const env = parsed.data;
  return Object.freeze({
    ...env,
    LOG_LEVEL: env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : 'info'),
    isProduction: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
  });
}

export const env = loadEnv();
