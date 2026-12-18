import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Product } from '../../src/modules/products/product.model.js';
import { Order } from '../../src/modules/orders/order.model.js';
import { Cart } from '../../src/modules/cart/cart.model.js';
import {
  SLUGS,
  productIdOf,
  resetAndSeed,
  startTestDb,
  testEnv,
  signedInAgent,
  validCheckout,
} from '../helpers/testDb.js';

let db;
let app;
let agent;
const ids = {};

const stockOf = async (id) => (await Product.findById(id).lean()).stock;
const placeOrder = (a, body = validCheckout(), key = randomUUID()) =>
  a.post('/api/v1/orders').set('Idempotency-Key', key).send(body);

beforeAll(async () => {
  db = await startTestDb();
  app = createApp({ env: testEnv() });
});
afterAll(() => db.disconnect());

beforeEach(async () => {
  await resetAndSeed();
  for (const [key, slug] of Object.entries(SLUGS)) ids[key] = await productIdOf(slug);
  agent = await signedInAgent(app);
});

async function fillCart(a = agent) {
  await a.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 2 }).expect(200);
  await a.post('/api/v1/cart/items').send({ productId: ids.gloves, quantity: 3 }).expect(200);
}

describe('POST /api/v1/orders', () => {
  it('places an order: snapshots items, decrements stock, clears the cart', async () => {
    await fillCart();
    const [drillBefore, glovesBefore] = [await stockOf(ids.drill), await stockOf(ids.gloves)];

    const res = await placeOrder(agent).expect(201);
    const order = res.body.data;

    expect(order.orderNumber).toMatch(/^ZW-\d{8}-[A-Z0-9]{6}$/);
    expect(res.headers.location).toBe(`/api/v1/orders/${order.orderNumber}`);
    expect(order).toMatchObject({
      status: 'PLACED',
      paymentMethod: 'PAY_ON_DELIVERY',
      customer: { fullName: 'Asha Rao', email: 'asha.rao@example.com', phone: '9876543210' },
      shippingAddress: { city: 'Bengaluru', state: 'Karnataka', pincode: '560058' },
    });
    // 2 × 3,499 + 3 × 349 = 8,045 → GST 1,448.10 → free shipping
    expect(order.totals).toEqual({
      itemCount: 5,
      subtotal: 804_500,
      tax: 144_810,
      shipping: 0,
      grandTotal: 949_310,
    });
    expect(order.items).toHaveLength(2);
    expect(order).not.toHaveProperty('idempotencyKey');
    expect(order).not.toHaveProperty('sessionId');

    expect(await stockOf(ids.drill)).toBe(drillBefore - 2);
    expect(await stockOf(ids.gloves)).toBe(glovesBefore - 3);

    const cart = await agent.get('/api/v1/cart').expect(200);
    expect(cart.body.data.items).toHaveLength(0);
  });

  it('keeps the order price snapshot even if the product price later changes', async () => {
    await fillCart();
    const { body } = await placeOrder(agent).expect(201);
    await Product.updateOne({ _id: ids.drill }, { $set: { pricePaise: 1 } });
    const res = await agent.get(`/api/v1/orders/${body.data.orderNumber}`).expect(200);
    expect(res.body.data.items.find((i) => i.productId === ids.drill).unitPricePaise).toBe(349_900);
  });

  it('rejects an empty cart with 400 EMPTY_CART', async () => {
    const res = await placeOrder(agent).expect(400);
    expect(res.body.error.code).toBe('EMPTY_CART');
    expect(await Order.countDocuments()).toBe(0);
  });

  it('validates customer and address details', async () => {
    await fillCart();
    const body = validCheckout();
    body.customer.phone = '123';
    body.shippingAddress.pincode = 'ABCDEF';
    const res = await placeOrder(agent, body).expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['customer.phone', 'shippingAddress.pincode']));
  });

  it('requires a well-formed Idempotency-Key header', async () => {
    await fillCart();
    const res = await agent.post('/api/v1/orders').send(validCheckout()).expect(400);
    expect(res.body.error.details[0].field).toBe('Idempotency-Key');
    await placeOrder(agent, validCheckout(), 'bad key!').expect(400);
  });

  it('is idempotent: retrying with the same key returns the same order once', async () => {
    await fillCart();
    const key = randomUUID();
    const first = await placeOrder(agent, validCheckout(), key).expect(201);
    const retry = await placeOrder(agent, validCheckout(), key).expect(200);
    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(retry.body.data.orderNumber).toBe(first.body.data.orderNumber);
    expect(await Order.countDocuments()).toBe(1);
    expect(await stockOf(ids.drill)).toBe(38); // decremented only once
  });

  it('handles concurrent double-submits with the same key as a single order', async () => {
    await fillCart();
    const key = randomUUID();
    const results = await Promise.all([
      placeOrder(agent, validCheckout(), key),
      placeOrder(agent, validCheckout(), key),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
    const numbers = new Set(results.map((r) => r.body.data.orderNumber));
    expect(numbers.size).toBe(1);
    expect(await Order.countDocuments()).toBe(1);
    expect(await stockOf(ids.drill)).toBe(38);
  });

  it('rejects reuse of an idempotency key from another account', async () => {
    await fillCart();
    const key = randomUUID();
    await placeOrder(agent, validCheckout(), key).expect(201);
    const other = await signedInAgent(app);
    await fillCart(other);
    const res = await placeOrder(other, validCheckout(), key).expect(409);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('rolls back everything when any line lacks stock (409, no partial decrement)', async () => {
    await agent.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 2 }).expect(200);
    await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.rotaryHammer, quantity: 3 })
      .expect(200);
    // Another buyer takes the rotary hammers after they were carted.
    await Product.updateOne({ _id: ids.rotaryHammer }, { $set: { stock: 1 } });

    const res = await placeOrder(agent).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.details.items).toEqual([
      expect.objectContaining({ productId: ids.rotaryHammer, requested: 3, available: 1 }),
    ]);
    expect(await stockOf(ids.drill)).toBe(40); // untouched
    expect(await stockOf(ids.rotaryHammer)).toBe(1);
    expect(await Order.countDocuments()).toBe(0);
    expect((await Cart.findOne().lean()).items).toHaveLength(2); // cart kept
  });

  it('never oversells when two customers race for the last units', async () => {
    const a = await signedInAgent(app);
    const b = await signedInAgent(app);
    await a
      .post('/api/v1/cart/items')
      .send({ productId: ids.rotaryHammer, quantity: 2 })
      .expect(200);
    await b
      .post('/api/v1/cart/items')
      .send({ productId: ids.rotaryHammer, quantity: 2 })
      .expect(200);

    const results = await Promise.all([placeOrder(a), placeOrder(b)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    expect(await stockOf(ids.rotaryHammer)).toBe(1);
    expect(await Order.countDocuments()).toBe(1);
  });

  it('rejects the order with PRICE_CHANGED when the total no longer matches', async () => {
    await fillCart();
    const res = await placeOrder(agent, {
      ...validCheckout(),
      expectedGrandTotalPaise: 100,
    }).expect(409);
    expect(res.body.error).toMatchObject({
      code: 'PRICE_CHANGED',
      details: { expectedGrandTotalPaise: 100, actualGrandTotalPaise: 949_310 },
    });
    expect(await Order.countDocuments()).toBe(0);
  });

  it('accepts the order when the expected total matches', async () => {
    await fillCart();
    await placeOrder(agent, { ...validCheckout(), expectedGrandTotalPaise: 949_310 }).expect(201);
  });
});

describe('GET /api/v1/orders/:orderNumber', () => {
  it('returns the order summary to its owner', async () => {
    await fillCart();
    const placed = await placeOrder(agent).expect(201);
    const res = await agent.get(`/api/v1/orders/${placed.body.data.orderNumber}`).expect(200);
    expect(res.body.data).toEqual(placed.body.data);
  });

  it('returns the order summary to the account that placed it', async () => {
    await fillCart();
    const placed = await placeOrder(agent).expect(201);
    const orderNumber = placed.body.data.orderNumber;

    // Another signed-in customer: 404 (not 403) so order numbers cannot be probed.
    const other = await signedInAgent(app);
    await other.get(`/api/v1/orders/${orderNumber}`).expect(404);
    // A guest: must sign in.
    const guest = await request(app).get(`/api/v1/orders/${orderNumber}`).expect(401);
    expect(guest.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 404 for unknown and 400 for malformed order numbers', async () => {
    await agent.get('/api/v1/orders/ZW-20260101-AAAAAA').expect(404);
    await agent.get('/api/v1/orders/12345').expect(400);
  });
});

describe('orders require an account', () => {
  it('rejects placing an order as a guest with 401', async () => {
    const guest = request.agent(app);
    await guest.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 1 }).expect(200);
    const res = await placeOrder(guest).expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(await Order.countDocuments()).toBe(0);
  });
});

describe('GET /api/v1/orders (order history)', () => {
  it("lists only the signed-in user's orders, newest first, with pagination", async () => {
    await fillCart();
    const first = (await placeOrder(agent).expect(201)).body.data;
    await agent.post('/api/v1/cart/items').send({ productId: ids.esp32, quantity: 1 }).expect(200);
    const second = (await placeOrder(agent).expect(201)).body.data;

    const other = await signedInAgent(app);
    await other.post('/api/v1/cart/items').send({ productId: ids.gloves, quantity: 1 });
    await placeOrder(other).expect(201);

    const res = await agent.get('/api/v1/orders').expect(200);
    expect(res.body.data.items.map((o) => o.orderNumber)).toEqual([
      second.orderNumber,
      first.orderNumber,
    ]);
    expect(res.body.data.pagination).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });

    const page2 = await agent.get('/api/v1/orders?limit=1&page=2').expect(200);
    expect(page2.body.data.items.map((o) => o.orderNumber)).toEqual([first.orderNumber]);
  });

  it('returns an empty history for a new account and 401 for guests', async () => {
    const res = await agent.get('/api/v1/orders').expect(200);
    expect(res.body.data.items).toEqual([]);
    await request(app).get('/api/v1/orders').expect(401);
  });
});
