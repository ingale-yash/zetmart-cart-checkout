import { Product } from '../modules/products/product.model.js';
import { Cart } from '../modules/cart/cart.model.js';
import { Order } from '../modules/orders/order.model.js';
import { seedProductsData } from './products.data.js';

/**
 * Idempotently upsert the demo catalogue (keyed by SKU). Re-running restores
 * prices and stock to their seed values.
 *
 * @param {{ reset?: boolean, products?: typeof seedProductsData }} [options]
 *   reset: also delete all carts and orders.
 */
export async function seedProducts({ reset = false, products = seedProductsData } = {}) {
  // Fail fast on bad seed data before touching the database (throws ValidationError).
  await Promise.all(products.map((p) => new Product(p).validate()));

  if (reset) {
    await Promise.all([Cart.deleteMany({}), Order.deleteMany({})]);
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
