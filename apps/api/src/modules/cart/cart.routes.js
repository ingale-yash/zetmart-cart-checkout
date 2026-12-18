import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { addItemBody, productIdParams, updateItemBody } from './cart.schemas.js';

/** @param {import('./cart.controller.js').CartController} controller */
export function cartRoutes(controller) {
  const router = Router();
  router.get('/', controller.get);
  router.delete('/', controller.clear);
  router.post('/items', validate({ body: addItemBody }), controller.addItem);
  router.patch(
    '/items/:productId',
    validate({ params: productIdParams, body: updateItemBody }),
    controller.updateItem,
  );
  router.delete('/items/:productId', validate({ params: productIdParams }), controller.removeItem);
  return router;
}
