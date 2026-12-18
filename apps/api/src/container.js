import mongoose from 'mongoose';
import { PRICING, PricingCalculator } from '@zetmart/shared';
import { ProductRepository } from './modules/products/product.repository.js';
import { ProductService } from './modules/products/product.service.js';
import { ProductController } from './modules/products/product.controller.js';
import { CartRepository } from './modules/cart/cart.repository.js';
import { CartService } from './modules/cart/cart.service.js';
import { CartController } from './modules/cart/cart.controller.js';
import { OrderRepository } from './modules/orders/order.repository.js';
import { OrderService } from './modules/orders/order.service.js';
import { OrderController } from './modules/orders/order.controller.js';

/**
 * Composition root: the single place where concrete classes are instantiated
 * and wired together (manual constructor injection, no framework magic).
 * Tests can override any dependency.
 *
 * @param {Partial<{ pricingCalculator: PricingCalculator,
 *   runInTransaction: (work: (session: import('mongoose').ClientSession) => Promise<any>) => Promise<any> }>} [overrides]
 */
export function createContainer(overrides = {}) {
  const pricingCalculator = overrides.pricingCalculator ?? new PricingCalculator(PRICING);
  const runInTransaction =
    overrides.runInTransaction ?? ((work) => mongoose.connection.transaction(work));

  const productRepository = new ProductRepository();
  const cartRepository = new CartRepository();
  const orderRepository = new OrderRepository();

  const productService = new ProductService(productRepository);
  const cartService = new CartService(cartRepository, productRepository, pricingCalculator);
  const orderService = new OrderService({
    orderRepository,
    cartRepository,
    productRepository,
    pricingCalculator,
    runInTransaction,
  });

  return {
    pricingCalculator,
    repositories: { productRepository, cartRepository, orderRepository },
    services: { productService, cartService, orderService },
    controllers: {
      productController: new ProductController(productService),
      cartController: new CartController(cartService),
      orderController: new OrderController(orderService),
    },
  };
}
