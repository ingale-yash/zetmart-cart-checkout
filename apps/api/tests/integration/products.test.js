import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { SLUGS, resetAndSeed, startTestDb, testEnv } from '../helpers/testDb.js';

let db;
let app;

beforeAll(async () => {
  db = await startTestDb();
  await resetAndSeed();
  app = createApp({ env: testEnv() });
});
afterAll(() => db.disconnect());

describe('GET /api/v1/health', () => {
  it('reports the API and database as up', async () => {
    const res = await request(app).get('/api/v1/health').expect(200);
    expect(res.body.data).toMatchObject({ status: 'ok', db: 'up' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});

describe('GET /api/v1/products', () => {
  it('lists active products with pagination metadata', async () => {
    const res = await request(app).get('/api/v1/products?limit=5').expect(200);
    expect(res.body.data.items).toHaveLength(5);
    expect(res.body.data.pagination).toEqual({ page: 1, limit: 5, total: 18, totalPages: 4 });
    const p = res.body.data.items[0];
    expect(p).toHaveProperty('id');
    expect(p).toHaveProperty('pricePaise');
    expect(p).not.toHaveProperty('_id');
  });

  it('filters by category', async () => {
    const res = await request(app)
      .get('/api/v1/products')
      .query({ category: 'Fasteners' })
      .expect(200);
    expect(res.body.data.items.length).toBe(3);
    expect(res.body.data.items.every((p) => p.category === 'Fasteners')).toBe(true);
  });

  it('searches case-insensitively across name, brand and SKU', async () => {
    const res = await request(app).get('/api/v1/products').query({ search: 'DRILL' }).expect(200);
    const names = res.body.data.items.map((p) => p.name);
    expect(names.length).toBeGreaterThanOrEqual(2);
    expect(names.every((n) => /drill/i.test(n))).toBe(true);
  });

  it('treats regex metacharacters in search as plain text', async () => {
    const res = await request(app).get('/api/v1/products').query({ search: '.*' }).expect(200);
    expect(res.body.data.items).toHaveLength(0);
  });

  it('sorts by price ascending and descending', async () => {
    const asc = await request(app).get('/api/v1/products?sort=price_asc&limit=48').expect(200);
    const prices = asc.body.data.items.map((p) => p.pricePaise);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const desc = await request(app).get('/api/v1/products?sort=price_desc&limit=1').expect(200);
    expect(desc.body.data.items[0].pricePaise).toBe(Math.max(...prices));
  });

  it('rejects invalid query parameters with a 400 and details', async () => {
    const res = await request(app).get('/api/v1/products?sort=cheapest&limit=1000').expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.field).sort()).toEqual(['limit', 'sort']);
  });
});

describe('GET /api/v1/products/categories', () => {
  it('returns every category with its product count', async () => {
    const res = await request(app).get('/api/v1/products/categories').expect(200);
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        { name: 'Power Tools', count: 4 },
        { name: 'Fasteners', count: 3 },
      ]),
    );
  });
});

describe('GET /api/v1/products/:slug', () => {
  it('returns full product details', async () => {
    const res = await request(app).get(`/api/v1/products/${SLUGS.drill}`).expect(200);
    expect(res.body.data).toMatchObject({
      slug: SLUGS.drill,
      pricePaise: 349_900,
      mrpPaise: 449_900,
      discountPercent: 22,
      inStock: true,
    });
    expect(res.body.data.specs.length).toBeGreaterThan(0);
  });

  it('returns 404 for an unknown product', async () => {
    const res = await request(app).get('/api/v1/products/does-not-exist').expect(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Product not found' });
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('returns 400 for a malformed slug', async () => {
    await request(app).get('/api/v1/products/Bad%20Slug!').expect(400);
  });
});

describe('cross-cutting behaviour', () => {
  it('returns JSON 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeTruthy();
  });

  it('serves the OpenAPI document', async () => {
    const res = await request(app).get('/api/openapi.json').expect(200);
    expect(res.body.openapi).toBe('3.1.0');
  });

  it('rate limits excessive requests with a 429', async () => {
    const limited = createApp({ env: testEnv({ RATE_LIMIT_PER_MIN: '3' }) });
    for (let i = 0; i < 3; i += 1) await request(limited).get('/api/v1/health').expect(200);
    const res = await request(limited).get('/api/v1/health').expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
