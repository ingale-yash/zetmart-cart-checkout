import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { PricingCalculator } from '@zetmart/shared/pricing';
import { fixtureProducts } from './fixtures.js';

/**
 * In-memory fake of the ZetMart API for component tests. It follows the real
 * API's contract (envelopes, error codes, totals via the shared calculator) so
 * tests exercise the real hooks, cache updates and UI end to end.
 */
const calc = new PricingCalculator();
const api = (path) => `${window.location.origin}/api/v1${path}`;
const ok = (data, init) => HttpResponse.json({ data }, init);
const fail = (status, code, message, details) =>
  HttpResponse.json({ error: { code, message, details, requestId: 'test' } }, { status });

export const TEST_ACCOUNT = Object.freeze({
  id: '65a000000000000000000001',
  name: 'Asha Rao',
  email: 'asha@example.com',
  password: 'Workshop42',
});

export const db = {
  cart: [],
  orders: new Map(),
  /** Registered accounts by email (includes passwords: fake server only). */
  users: new Map(),
  /** The account signed in to this (single) browser, or null. */
  currentUser: null,
  reset() {
    this.cart = [];
    this.orders = new Map();
    this.users = new Map([[TEST_ACCOUNT.email, { ...TEST_ACCOUNT }]]);
    this.currentUser = null;
  },
};

/** Start a test already signed in. */
export function signIn(account = TEST_ACCOUNT) {
  db.currentUser = { id: account.id, name: account.name, email: account.email };
}

const publicUser = ({ id, name, email }) => ({ id, name, email });
const unauthenticated = () => fail(401, 'UNAUTHENTICATED', 'Please sign in to continue');

const productById = (id) => fixtureProducts.find((p) => p.id === id);

export function cartDTO() {
  const items = db.cart.map(({ productId, quantity }) => {
    const p = productById(productId);
    return {
      productId,
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      image: p.images[0],
      unit: p.unit,
      unitPricePaise: p.pricePaise,
      mrpPaise: p.mrpPaise,
      quantity,
      maxQuantity: Math.min(p.stock, 20),
      lineTotalPaise: p.pricePaise * quantity,
    };
  });
  return {
    items,
    totals: calc.calculate(
      items.map((i) => ({ unitPricePaise: i.unitPricePaise, quantity: i.quantity })),
    ),
    notices: [],
  };
}

export const handlers = [
  http.get(api('/auth/me'), () => ok({ user: db.currentUser })),
  http.post(api('/auth/register'), async ({ request }) => {
    const { name, email, password } = await request.json();
    const key = email.trim().toLowerCase();
    if (db.users.has(key)) {
      return fail(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    const user = {
      id: `65a00000000000000000${String(db.users.size + 1).padStart(4, '0')}`,
      name,
      email: key,
      password,
    };
    db.users.set(key, user);
    db.currentUser = publicUser(user);
    return ok({ user: db.currentUser }, { status: 201 });
  }),
  http.post(api('/auth/login'), async ({ request }) => {
    const { email, password } = await request.json();
    const user = db.users.get(email.trim().toLowerCase());
    if (!user || user.password !== password) {
      return fail(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
    }
    db.currentUser = publicUser(user);
    return ok({ user: db.currentUser });
  }),
  http.post(api('/auth/logout'), () => {
    db.currentUser = null;
    return ok({ user: null });
  }),
  http.get(api('/products'), ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get('category');
    const search = url.searchParams.get('search')?.toLowerCase();
    let items = fixtureProducts;
    if (category) items = items.filter((p) => p.category === category);
    if (search) items = items.filter((p) => p.name.toLowerCase().includes(search));
    return ok({ items, pagination: { page: 1, limit: 12, total: items.length, totalPages: 1 } });
  }),
  http.get(api('/products/categories'), () => {
    const counts = {};
    for (const p of fixtureProducts) counts[p.category] = (counts[p.category] ?? 0) + 1;
    return ok(Object.entries(counts).map(([name, count]) => ({ name, count })));
  }),
  http.get(api('/products/:slug'), ({ params }) => {
    const p = fixtureProducts.find((x) => x.slug === params.slug);
    return p ? ok(p) : fail(404, 'NOT_FOUND', 'Product not found');
  }),
  http.get(api('/cart'), () => ok(cartDTO())),
  http.post(api('/cart/items'), async ({ request }) => {
    const { productId, quantity = 1 } = await request.json();
    const p = productById(productId);
    if (!p) return fail(404, 'NOT_FOUND', 'Product not found');
    const line = db.cart.find((l) => l.productId === productId);
    const next = (line?.quantity ?? 0) + quantity;
    if (next > Math.min(p.stock, 20)) {
      return fail(
        409,
        'QUANTITY_UNAVAILABLE',
        `Only ${p.stock} unit(s) of ${p.name} are available`,
      );
    }
    if (line) line.quantity = next;
    else db.cart.push({ productId, quantity });
    return ok(cartDTO());
  }),
  http.patch(api('/cart/items/:productId'), async ({ params, request }) => {
    const { quantity } = await request.json();
    const line = db.cart.find((l) => l.productId === params.productId);
    if (!line) return fail(404, 'NOT_FOUND', 'Cart item not found');
    line.quantity = quantity;
    return ok(cartDTO());
  }),
  http.delete(api('/cart/items/:productId'), ({ params }) => {
    db.cart = db.cart.filter((l) => l.productId !== params.productId);
    return ok(cartDTO());
  }),
  http.get(api('/orders'), () => {
    if (!db.currentUser) return unauthenticated();
    const items = [...db.orders.values()].reverse();
    return ok({ items, pagination: { page: 1, limit: 10, total: items.length, totalPages: 1 } });
  }),
  http.post(api('/orders'), async ({ request }) => {
    if (!db.currentUser) return unauthenticated();
    const body = await request.json();
    if (!request.headers.get('Idempotency-Key'))
      return fail(400, 'VALIDATION_ERROR', 'Missing key');
    if (!db.cart.length) return fail(400, 'EMPTY_CART', 'Your cart is empty');
    const cart = cartDTO();
    const order = {
      orderNumber: 'ZW-20261218-TEST01',
      status: 'PLACED',
      placedAt: new Date('2026-12-18T10:00:00Z').toISOString(),
      paymentMethod: 'PAY_ON_DELIVERY',
      currency: 'INR',
      taxRate: 0.18,
      customer: body.customer,
      shippingAddress: body.shippingAddress,
      notes: body.notes ?? null,
      items: cart.items,
      totals: {
        itemCount: cart.totals.itemCount,
        subtotal: cart.totals.subtotal,
        tax: cart.totals.tax,
        shipping: cart.totals.shipping,
        grandTotal: cart.totals.grandTotal,
      },
    };
    db.orders.set(order.orderNumber, order);
    db.cart = [];
    return ok(order, { status: 201 });
  }),
  http.get(api('/orders/:orderNumber'), ({ params }) => {
    if (!db.currentUser) return unauthenticated();
    const order = db.orders.get(params.orderNumber);
    return order ? ok(order) : fail(404, 'NOT_FOUND', 'Order not found');
  }),
];

export const server = setupServer(...handlers);
