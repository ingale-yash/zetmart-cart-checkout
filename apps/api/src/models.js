import { Product } from './modules/products/product.model.js';
import { Cart } from './modules/cart/cart.model.js';
import { Order } from './modules/orders/order.model.js';
import { User } from './modules/auth/user.model.js';
import { Session } from './modules/auth/session.model.js';

export const models = Object.freeze({ Product, Cart, Order, User, Session });

/** Build every collection's indexes (unique constraints must exist before traffic). */
export function initModels() {
  return Promise.all(Object.values(models).map((model) => model.init()));
}
