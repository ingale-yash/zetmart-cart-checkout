/**
 * Base class for all expected (operational) errors. Anything that is not an
 * AppError is treated as an unexpected 500 by the error handler.
 */
export class AppError extends Error {
  /**
   * @param {string} message human-readable message (safe to show to clients)
   * @param {{ status?: number, code?: string, details?: unknown }} [options]
   */
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', details } = {}) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Request validation failed', details) {
    super(message, { status: 400, code: 'VALIDATION_ERROR', details });
  }
}

export class BadRequestError extends AppError {
  constructor(message, code = 'BAD_REQUEST', details) {
    super(message, { status: 400, code, details });
  }
}

export class NotFoundError extends AppError {
  /** @param {string} resource e.g. "Product" */
  constructor(resource = 'Resource', details) {
    super(`${resource} not found`, { status: 404, code: 'NOT_FOUND', details });
  }
}

export class ConflictError extends AppError {
  constructor(message, code = 'CONFLICT', details) {
    super(message, { status: 409, code, details });
  }
}

/** Thrown when requested quantities exceed available stock. */
export class InsufficientStockError extends ConflictError {
  /** @param {Array<{ productId: string, name: string, requested: number, available: number }>} items */
  constructor(items) {
    super('Some items do not have enough stock', 'INSUFFICIENT_STOCK', { items });
  }
}

/** The request needs a signed-in user (or the credentials were wrong). */
export class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in to continue', code = 'UNAUTHENTICATED') {
    super(message, { status: 401, code });
  }
}
