import { randomUUID } from 'node:crypto';
import { userCartId } from '../modules/auth/auth.service.js';

export const CART_COOKIE = 'cartId';
export const CART_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * The visitor's guest cart id from its cookie, if present and well-formed.
 * @param {import('express').Request} req
 */
export function readGuestCartId(req) {
  const value = req.cookies?.[CART_COOKIE];
  return typeof value === 'string' && UUID_RE.test(value) ? value : null;
}

/**
 * Cart session. Signed-in users use their account cart (`user:<id>`), so the
 * same cart follows them across devices. Guests get an opaque, random cart id
 * in an httpOnly cookie (not readable by JS, so not stealable via XSS). Either
 * id is only a lookup key: prices and stock always come from the database.
 *
 * @param {{ secure: boolean }} options
 */
export function cartSession({ secure }) {
  return function attachCartId(req, res, next) {
    if (req.user) {
      req.cartId = userCartId(req.user.id);
      return next();
    }
    const cartId = readGuestCartId(req) ?? randomUUID();

    // (Re)issue the cookie on every request so active carts get a sliding expiry.
    res.cookie(CART_COOKIE, cartId, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: CART_TTL_MS,
      path: '/api',
    });
    req.cartId = cartId;
    return next();
  };
}
