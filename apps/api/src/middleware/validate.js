import { ValidationError } from '../core/errors.js';

/**
 * Validate request parts against Zod schemas. Parsed (coerced, defaulted,
 * stripped) values are exposed on `req.validated` so controllers never read
 * raw, unvalidated input.
 *
 * @param {{ body?: import('zod').ZodType, query?: import('zod').ZodType, params?: import('zod').ZodType }} schemas
 */
export function validate(schemas) {
  return function validateRequest(req, _res, next) {
    const validated = {};
    const issues = [];

    for (const part of /** @type {const} */ (['params', 'query', 'body'])) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            location: part,
            field: issue.path.join('.') || undefined,
            message: issue.message,
          });
        }
      }
    }

    if (issues.length) return next(new ValidationError('Request validation failed', issues));
    req.validated = validated;
    return next();
  };
}
