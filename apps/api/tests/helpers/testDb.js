import { Database } from '../../src/config/db.js';
import { Product } from '../../src/modules/products/product.model.js';
import { Cart } from '../../src/modules/cart/cart.model.js';
import { Order } from '../../src/modules/orders/order.model.js';
import { seedProducts } from '../../src/seed/seed.js';
import { loadEnv } from '../../src/config/env.js';

/** Boot a throw-away in-memory MongoDB replica set (transactions supported). */
export async function startTestDb() {
  const db = new Database();
  await db.connect({ persistDir: null });
  await Promise.all([Product.init(), Cart.init(), Order.init()]);
  return db;
}

/** Wipe all collections and load the seed catalogue. */
export async function resetAndSeed() {
  await Promise.all([Product.deleteMany({}), Cart.deleteMany({}), Order.deleteMany({})]);
  await seedProducts();
}

/** Env for app instances under test (high rate limits unless overridden). */
export function testEnv(overrides = {}) {
  return {
    ...loadEnv({
      NODE_ENV: 'test',
      RATE_LIMIT_PER_MIN: '10000',
      ORDER_RATE_LIMIT_PER_MIN: '10000',
      ...overrides,
    }),
  };
}

export const SLUGS = {
  drill: 'voltforge-650w-impact-drill-13mm', // ₹3,499 · stock 40
  rotaryHammer: 'torqon-800w-sds-plus-rotary-hammer', // ₹6,799 · stock 3
  screwdriverSet: 'shakti-32-in-1-precision-screwdriver-set', // ₹599 · stock 0
  gloves: 'kavach-cut-resistant-gloves-level-5', // ₹349 · stock 75
  esp32: 'circuitry-labs-esp32-devkit-v1', // ₹549 · stock 150
};

/** @param {string} slug */
export async function productIdOf(slug) {
  const p = await Product.findOne({ slug }).lean();
  return String(p._id);
}

export const validCheckout = () => ({
  customer: { fullName: 'Asha Rao', email: 'asha.rao@example.com', phone: '98765 43210' },
  shippingAddress: {
    line1: '42, 2nd Cross, Peenya Industrial Area',
    line2: 'Phase 2',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560058',
  },
});
