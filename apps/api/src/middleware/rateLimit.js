import { rateLimit } from 'express-rate-limit';
import { AppError } from '../core/errors.js';

/**
 * @param {{ perMinute: number, name: string }} options
 */
export function createRateLimiter({ perMinute, name }) {
  return rateLimit({
    windowMs: 60_000,
    limit: perMinute,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new AppError(`Too many ${name} requests. Please slow down and retry shortly.`, {
          status: 429,
          code: 'RATE_LIMITED',
        }),
      ),
  });
}
