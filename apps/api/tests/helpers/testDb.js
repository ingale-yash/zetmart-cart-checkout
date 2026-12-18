import request from 'supertest';
import { Database } from '../../src/config/db.js';
import { initModels, models } from '../../src/models.js';
import { Product } from '../../src/modules/products/product.model.js';
import { seedProducts } from '../../src/seed/seed.js';
import { loadEnv } from '../../src/config/env.js';

/** Boot a throw-away in-memory MongoDB replica set (transactions supported). */
export async function startTestDb() {
  const db = new Database();
  await db.connect({ persistDir: null });
  await initModels();
  return db;
}

/** Wipe all collections and load the seed catalogue. */
export async function resetAndSeed() {
  await Promise.all(Object.values(models).map((model) => model.deleteMany({})));
  await seedProducts();
}

/** Env for app instances under test (high rate limits unless overridden). */
export function testEnv(overrides = {}) {
  return {
    ...loadEnv({
      NODE_ENV: 'test',
      RATE_LIMIT_PER_MIN: '10000',
      ORDER_RATE_LIMIT_PER_MIN: '10000',
      AUTH_RATE_LIMIT_PER_MIN: '10000',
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

export const TEST_PASSWORD = 'Workshop42';
let userSeq = 0;

/** A unique, valid sign-up payload. */
export const newAccount = (overrides = {}) => {
  userSeq += 1;
  return {
    name: 'Asha Rao',
    email: `buyer${userSeq}.${Date.now()}@example.com`,
    password: TEST_PASSWORD,
    ...overrides,
  };
};

/**
 * A supertest agent (keeps cookies) that is signed in to a brand-new account.
 * @param {import('express').Express} app
 */
export async function signedInAgent(app, overrides = {}) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send(newAccount(overrides)).expect(201);
  return agent;
}
