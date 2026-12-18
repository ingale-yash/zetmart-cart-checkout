import { Product } from '../modules/products/product.model.js';
import { Cart } from '../modules/cart/cart.model.js';
import { Order } from '../modules/orders/order.model.js';
import { User } from '../modules/auth/user.model.js';
import { Session } from '../modules/auth/session.model.js';
import { seedProductsData } from './products.data.js';

/**
 * Idempotently upsert the demo catalogue (keyed by SKU). Re-running restores
 * prices and stock to their seed values.
 *
 * @param {{ reset?: boolean, products?: typeof seedProductsData }} [options]
 *   reset: also delete all carts, orders, accounts and sessions.
 */
export async function seedProducts({ reset = false, products = seedProductsData } = {}) {
  // Fail fast on bad seed data before touching the database (throws ValidationError).
  await Promise.all(products.map((p) => new Product(p).validate()));

  if (reset) {
    await Promise.all([Cart, Order, Session, User].map((model) => model.deleteMany({})));
  }

  const now = new Date();
  const result = await Product.bulkWrite(
    products.map(({ createdAt, ...p }) => ({
      updateOne: {
        filter: { sku: p.sku },
        update: { $set: { ...p, updatedAt: now }, $setOnInsert: { createdAt } },
        upsert: true,
        timestamps: false,
      },
    })),
  );
  return {
    products: products.length,
    inserted: result.upsertedCount,
    updated: result.modifiedCount,
  };
}
