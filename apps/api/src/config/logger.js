import { createRequire } from 'node:module';
import pino from 'pino';
import { env } from './env.js';

/** Pretty logs in development when pino-pretty (a dev dependency) is installed. */
function canUsePrettyLogs() {
  if (env.NODE_ENV !== 'development') return false;
  try {
    createRequire(import.meta.url).resolve('pino-pretty');
    return true;
  } catch {
    return false;
  }
}

/** Application-wide structured logger (JSON in production, pretty in dev). */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: ['req.headers.cookie', 'res.headers["set-cookie"]', '*.email', '*.phone'],
    censor: '[redacted]',
  },
  ...(canUsePrettyLogs()
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
        },
      }
    : {}),
});
