import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { listProductsQuery, productSlugParams } from './product.schemas.js';

/** @param {import('./product.controller.js').ProductController} controller */
export function productRoutes(controller) {
  const router = Router();
  router.get('/', validate({ query: listProductsQuery }), controller.list);
  router.get('/categories', controller.categories);
  router.get('/:slug', validate({ params: productSlugParams }), controller.getBySlug);
  return router;
}
