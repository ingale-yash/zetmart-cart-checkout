import mongoose from 'mongoose';
import { AppError, NotFoundError } from '../core/errors.js';

/** 404 for any /api route that did not match. */
export function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl}`));
}

/**
 * Translate an arbitrary thrown value into an AppError.
 * @param {any} err
 * @returns {AppError}
 */
export function normalizeError(err) {
  if (err instanceof AppError) return err;

  // Malformed / oversized JSON bodies (from express.json)
  if (err?.type === 'entity.parse.failed') {
    return new AppError('Malformed JSON body', { status: 400, code: 'INVALID_JSON' });
  }
  if (err?.type === 'entity.too.large') {
    return new AppError('Request body too large', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
  }
  if (err instanceof mongoose.Error.CastError) {
    return new AppError(`Invalid value for ${err.path}`, { status: 400, code: 'INVALID_ID' });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return new AppError('Validation failed', {
      status: 400,
      code: 'VALIDATION_ERROR',
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
  }
  if (err?.code === 11000) {
    return new AppError('Duplicate resource', { status: 409, code: 'DUPLICATE' });
  }
  return new AppError('Something went wrong. Please try again.', {
    status: 500,
    code: 'INTERNAL_ERROR',
  });
}

/**
 * Central error handler: one consistent JSON error shape for every failure.
 * `{ error: { code, message, details?, requestId } }`
 */
// Express recognises error handlers by their 4-argument signature, so `_next` must stay.
export function errorHandler(err, req, res, _next) {
  const appError = normalizeError(err);

  if (appError.status >= 500) {
    req.log?.error({ err }, 'Unhandled error');
  } else {
    req.log?.warn({ code: appError.code, status: appError.status }, appError.message);
  }

  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details !== undefined ? { details: appError.details } : {}),
      requestId: req.id,
    },
  });
}
