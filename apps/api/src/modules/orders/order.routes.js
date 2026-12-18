import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/authenticate.js';
import { listOrdersQuery, orderNumberParams, placeOrderBody } from './order.schemas.js';

/**
 * @param {import('./order.controller.js').OrderController} controller
 * @param {{ placeOrderLimiter: import('express').RequestHandler }} options
 */
export function orderRoutes(controller, { placeOrderLimiter }) {
  const router = Router();
  router.use(requireAuth); // orders belong to accounts
  router.get('/', validate({ query: listOrdersQuery }), controller.listMine);
  router.post('/', placeOrderLimiter, validate({ body: placeOrderBody }), controller.place);
  router.get('/:orderNumber', validate({ params: orderNumberParams }), controller.getByOrderNumber);
  return router;
}
