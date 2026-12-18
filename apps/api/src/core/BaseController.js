/**
 * Base class for HTTP controllers. Provides consistent response helpers and
 * auto-binds handler methods so they can be passed straight to Express routes.
 */
export class BaseController {
  constructor() {
    const proto = Object.getPrototypeOf(this);
    for (const key of Object.getOwnPropertyNames(proto)) {
      const value = this[key];
      if (key !== 'constructor' && typeof value === 'function') {
        this[key] = wrapAsync(value.bind(this));
      }
    }
  }

  /**
   * @param {import('express').Response} res
   * @param {unknown} data
   * @param {number} [status]
   */
  ok(res, data, status = 200) {
    return res.status(status).json({ data });
  }

  /** @param {import('express').Response} res @param {unknown} data */
  created(res, data) {
    return this.ok(res, data, 201);
  }
}

/**
 * Forward rejected promises from async handlers to Express' error pipeline.
 * (Express 5 does this natively; kept explicit so behaviour is obvious.)
 * @param {Function} fn
 */
export function wrapAsync(fn) {
  return function asyncHandler(req, res, next) {
    return Promise.resolve(fn(req, res, next)).catch(next);
  };
}
