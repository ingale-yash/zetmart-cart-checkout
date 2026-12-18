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
import { UserRepository } from './modules/auth/user.repository.js';
import { SessionRepository } from './modules/auth/session.repository.js';
import { PasswordHasher } from './modules/auth/PasswordHasher.js';
import { AuthService } from './modules/auth/auth.service.js';
import { AuthController } from './modules/auth/auth.controller.js';

/**
 * Composition root: the single place where concrete classes are instantiated
 * and wired together (manual constructor injection, no framework magic).
 * Tests can override any dependency.
 *
 * @param {Partial<{ pricingCalculator: PricingCalculator,
 *   passwordHasher: PasswordHasher,
 *   secureCookies: boolean,
 *   runInTransaction: (work: (session: import('mongoose').ClientSession) => Promise<any>) => Promise<any> }>} [overrides]
 */
export function createContainer(overrides = {}) {
  const passwordHasher = overrides.passwordHasher ?? new PasswordHasher();
  const secureCookies = overrides.secureCookies ?? false;
  const pricingCalculator = overrides.pricingCalculator ?? new PricingCalculator(PRICING);
  const runInTransaction =
    overrides.runInTransaction ?? ((work) => mongoose.connection.transaction(work));

  const productRepository = new ProductRepository();
  const cartRepository = new CartRepository();
  const orderRepository = new OrderRepository();
  const userRepository = new UserRepository();
  const sessionRepository = new SessionRepository();

  const productService = new ProductService(productRepository);
  const cartService = new CartService(cartRepository, productRepository, pricingCalculator);
  const orderService = new OrderService({
    orderRepository,
    cartRepository,
    productRepository,
    pricingCalculator,
    runInTransaction,
  });
  const authService = new AuthService({
    userRepository,
    sessionRepository,
    cartService,
    passwordHasher,
  });

  return {
    pricingCalculator,
    repositories: {
      productRepository,
      cartRepository,
      orderRepository,
      userRepository,
      sessionRepository,
    },
    services: { productService, cartService, orderService, authService },
    controllers: {
      productController: new ProductController(productService),
      cartController: new CartController(cartService),
      orderController: new OrderController(orderService),
      authController: new AuthController(authService, { secure: secureCookies }),
    },
  };
}
