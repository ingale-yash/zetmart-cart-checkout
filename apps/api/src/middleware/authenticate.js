import { UnauthorizedError } from '../core/errors.js';
import { SESSION_TTL_MS } from '../modules/auth/auth.service.js';

export const SESSION_COOKIE = 'sid';

/** @param {{ secure: boolean }} options */
export const sessionCookieOptions = ({ secure }) => ({
  httpOnly: true, // not readable by JavaScript, so not stealable through XSS
  sameSite: 'lax', // not sent on cross-site POSTs (CSRF protection)
  secure,
  path: '/api',
});

/**
 * Resolves the session cookie to `req.user` (or null). Never rejects a request
 * on its own: routes that need a user add `requireAuth`.
 *
 * @param {import('../modules/auth/auth.service.js').AuthService} authService
 * @param {{ secure: boolean }} options
 */
export function authenticate(authService, { secure }) {
  return async function resolveUser(req, res, next) {
    req.user = null;
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || !token) return next();
    try {
      req.user = await authService.resolveSession(token);
    } catch (err) {
      return next(err);
    }
    // Expired or revoked: drop the stale cookie.
    if (!req.user) res.clearCookie(SESSION_COOKIE, sessionCookieOptions({ secure }));
    return next();
  };
}

/** 401 unless a user is signed in. */
export function requireAuth(req, _res, next) {
  next(req.user ? undefined : new UnauthorizedError());
}

/**
 * @param {import('express').Response} res
 * @param {string} token
 * @param {{ secure: boolean }} options
 */
export function setSessionCookie(res, token, { secure }) {
  res.cookie(SESSION_COOKIE, token, {
    ...sessionCookieOptions({ secure }),
    maxAge: SESSION_TTL_MS,
  });
}
