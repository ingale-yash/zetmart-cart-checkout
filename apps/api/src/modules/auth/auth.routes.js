import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { loginBody, registerBody } from './auth.schemas.js';

/**
 * @param {import('./auth.controller.js').AuthController} controller
 * @param {{ credentialsLimiter: import('express').RequestHandler }} options
 */
export function authRoutes(controller, { credentialsLimiter }) {
  const router = Router();
  router.post(
    '/register',
    credentialsLimiter,
    validate({ body: registerBody }),
    controller.register,
  );
  router.post('/login', credentialsLimiter, validate({ body: loginBody }), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', controller.me);
  return router;
}
