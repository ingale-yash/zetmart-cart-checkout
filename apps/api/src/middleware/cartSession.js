import { randomUUID } from 'node:crypto';

export const CART_COOKIE = 'cartId';
export const CART_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Anonymous cart session. Every visitor gets an opaque, random cart id in an
 * httpOnly cookie (not readable by JS, so not stealable via XSS). The id is
 * only a lookup key: prices and stock always come from the database.
 *
 * @param {{ secure: boolean }} options
 */
export function cartSession({ secure }) {
  return function attachCartId(req, res, next) {
    const existing = req.cookies?.[CART_COOKIE];
    const cartId = typeof existing === 'string' && UUID_RE.test(existing) ? existing : randomUUID();

    // (Re)issue the cookie on every request so active carts get a sliding expiry.
    res.cookie(CART_COOKIE, cartId, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: CART_TTL_MS,
      path: '/api',
    });
    req.cartId = cartId;
    next();
  };
}
