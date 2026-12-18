import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { orderNumberParams, placeOrderBody } from './order.schemas.js';

/**
 * @param {import('./order.controller.js').OrderController} controller
 * @param {{ placeOrderLimiter: import('express').RequestHandler }} options
 */
export function orderRoutes(controller, { placeOrderLimiter }) {
  const router = Router();
  router.post('/', placeOrderLimiter, validate({ body: placeOrderBody }), controller.place);
  router.get('/:orderNumber', validate({ params: orderNumberParams }), controller.getByOrderNumber);
  return router;
}
