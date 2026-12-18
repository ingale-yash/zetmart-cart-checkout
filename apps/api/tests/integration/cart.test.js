import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Product } from '../../src/modules/products/product.model.js';
import { SLUGS, productIdOf, resetAndSeed, startTestDb, testEnv } from '../helpers/testDb.js';

let db;
let app;
let agent; // supertest agent keeps the cartId cookie like a browser
const ids = {};

beforeAll(async () => {
  db = await startTestDb();
  app = createApp({ env: testEnv() });
});
afterAll(() => db.disconnect());

beforeEach(async () => {
  await resetAndSeed();
  for (const [key, slug] of Object.entries(SLUGS)) ids[key] = await productIdOf(slug);
  agent = request.agent(app);
});

describe('cart session', () => {
  it('issues an httpOnly cartId cookie and returns an empty cart', async () => {
    const res = await agent.get('/api/v1/cart').expect(200);
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('cartId='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(res.body.data).toMatchObject({ items: [], totals: { subtotal: 0, grandTotal: 0 } });
  });

  it('ignores a forged / malformed cartId cookie and issues a fresh one', async () => {
    const res = await request(app)
      .get('/api/v1/cart')
      .set('Cookie', 'cartId={"$ne":null}')
      .expect(200);
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('cartId='));
    expect(cookie).toMatch(/^cartId=[0-9a-f-]{36};/);
  });

  it('keeps carts isolated between visitors', async () => {
    await agent.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 1 }).expect(200);
    const other = await request.agent(app).get('/api/v1/cart').expect(200);
    expect(other.body.data.items).toHaveLength(0);
  });
});

describe('POST /api/v1/cart/items', () => {
  it('adds an item and computes totals server-side', async () => {
    const res = await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.gloves, quantity: 2 })
      .expect(200);
    const { items, totals } = res.body.data;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      slug: SLUGS.gloves,
      quantity: 2,
      unitPricePaise: 34_900,
      lineTotalPaise: 69_800,
    });
    expect(totals).toMatchObject({
      itemCount: 2,
      subtotal: 69_800,
      tax: 12_564,
      shipping: 14_900,
      grandTotal: 97_264,
    });
  });

  it('defaults quantity to 1 and merges repeated adds', async () => {
    await agent.post('/api/v1/cart/items').send({ productId: ids.esp32 }).expect(200);
    const res = await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.esp32, quantity: 4 })
      .expect(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(5);
  });

  it('caps quantity at available stock (409 QUANTITY_UNAVAILABLE)', async () => {
    await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.rotaryHammer, quantity: 3 })
      .expect(200);
    const res = await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.rotaryHammer, quantity: 1 })
      .expect(409);
    expect(res.body.error).toMatchObject({
      code: 'QUANTITY_UNAVAILABLE',
      details: { maxQuantity: 3, inCart: 3 },
    });
  });

  it('rejects out-of-stock products (409 OUT_OF_STOCK)', async () => {
    const res = await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.screwdriverSet })
      .expect(409);
    expect(res.body.error.code).toBe('OUT_OF_STOCK');
  });

  it('enforces the per-line maximum of 20 units', async () => {
    await agent.post('/api/v1/cart/items').send({ productId: ids.esp32, quantity: 21 }).expect(400);
  });

  it.each([
    [{ productId: 'not-an-id', quantity: 1 }, 'productId'],
    [{ productId: '507f1f77bcf86cd799439011', quantity: 0 }, 'quantity'],
    [{ productId: '507f1f77bcf86cd799439011', quantity: 1.5 }, 'quantity'],
    [{ productId: '507f1f77bcf86cd799439011', quantity: '2' }, 'quantity'],
    [{ productId: { $gt: '' }, quantity: 1 }, 'productId'],
  ])('rejects invalid body %j', async (body, field) => {
    const res = await agent.post('/api/v1/cart/items').send(body).expect(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  it('rejects unknown fields such as a client-supplied price', async () => {
    const res = await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.drill, quantity: 1, pricePaise: 1 })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for a valid but unknown product id', async () => {
    await agent
      .post('/api/v1/cart/items')
      .send({ productId: '507f1f77bcf86cd799439011' })
      .expect(404);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await agent
      .post('/api/v1/cart/items')
      .set('Content-Type', 'application/json')
      .send('{"productId":')
      .expect(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('PATCH / DELETE cart items', () => {
  beforeEach(async () => {
    await agent.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 1 }).expect(200);
    await agent.post('/api/v1/cart/items').send({ productId: ids.gloves, quantity: 1 }).expect(200);
  });

  it('updates quantity and re-computes totals (free shipping at ₹5,000+)', async () => {
    const res = await agent
      .patch(`/api/v1/cart/items/${ids.drill}`)
      .send({ quantity: 2 })
      .expect(200);
    const { items, totals } = res.body.data;
    expect(items.find((i) => i.productId === ids.drill).quantity).toBe(2);
    // 2 × 3,499 + 349 = 7,347 ⇒ free shipping
    expect(totals).toMatchObject({
      subtotal: 734_700,
      shipping: 0,
      tax: 132_246,
      grandTotal: 866_946,
    });
  });

  it('rejects quantities above stock', async () => {
    await agent
      .post('/api/v1/cart/items')
      .send({ productId: ids.rotaryHammer, quantity: 1 })
      .expect(200);
    const res = await agent
      .patch(`/api/v1/cart/items/${ids.rotaryHammer}`)
      .send({ quantity: 4 })
      .expect(409);
    expect(res.body.error.details.maxQuantity).toBe(3);
  });

  it('returns 404 when updating a product that is not in the cart', async () => {
    await agent.patch(`/api/v1/cart/items/${ids.esp32}`).send({ quantity: 1 }).expect(404);
  });

  it('removes an item (idempotently)', async () => {
    let res = await agent.delete(`/api/v1/cart/items/${ids.drill}`).expect(200);
    expect(res.body.data.items.map((i) => i.productId)).toEqual([ids.gloves]);
    res = await agent.delete(`/api/v1/cart/items/${ids.drill}`).expect(200);
    expect(res.body.data.items).toHaveLength(1);
  });

  it('clears the cart', async () => {
    const res = await agent.delete('/api/v1/cart').expect(200);
    expect(res.body.data.items).toHaveLength(0);
    expect(res.body.data.totals.grandTotal).toBe(0);
  });

  it('reflects live price changes and stock drops on the next read', async () => {
    await Product.updateOne({ _id: ids.gloves }, { $set: { pricePaise: 39_900 } });
    await Product.updateOne({ _id: ids.drill }, { $set: { stock: 0 } });
    const res = await agent.get('/api/v1/cart').expect(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0]).toMatchObject({ productId: ids.gloves, unitPricePaise: 39_900 });
    expect(res.body.data.notices[0].type).toBe('OUT_OF_STOCK');
  });
});
