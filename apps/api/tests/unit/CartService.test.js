import { beforeEach, describe, expect, it } from 'vitest';
import { CartService } from '../../src/modules/cart/cart.service.js';
import { PricingCalculator } from '@zetmart/shared';
import { ConflictError, NotFoundError } from '../../src/core/errors.js';

/**
 * Unit tests run the CartService against in-memory fakes, showing that the
 * business logic is independent of MongoDB thanks to constructor injection.
 */
class FakeProductRepository {
  constructor(products) {
    this.products = new Map(products.map((p) => [p._id, p]));
  }
  async findById(id) {
    return this.products.get(id) ?? null;
  }
  async findManyByIds(ids) {
    return ids.map((id) => this.products.get(String(id))).filter(Boolean);
  }
}

class FakeCartRepository {
  carts = new Map();
  async findByCartId(cartId) {
    return this.carts.get(cartId) ?? null;
  }
  async saveItems(cartId, items) {
    const cart = { cartId, items: items.map((i) => ({ ...i })) };
    this.carts.set(cartId, cart);
    return cart;
  }
  async clear(cartId) {
    if (this.carts.has(cartId)) this.carts.get(cartId).items = [];
  }
}

const product = (id, overrides = {}) => ({
  _id: id,
  slug: `product-${id}`,
  sku: `SKU-${id}`,
  name: `Product ${id}`,
  brand: 'Brand',
  unit: 'pc',
  images: [`/images/${id}.svg`],
  pricePaise: 10_000,
  mrpPaise: 12_000,
  stock: 10,
  isActive: true,
  ...overrides,
});

describe('CartService', () => {
  let products;
  let carts;
  let service;
  const CART = 'cart-1';

  beforeEach(() => {
    products = new FakeProductRepository([
      product('a'),
      product('b', { pricePaise: 250_000, stock: 50 }),
      product('soldout', { stock: 0 }),
      product('few', { stock: 2 }),
    ]);
    carts = new FakeCartRepository();
    service = new CartService(carts, products, new PricingCalculator());
  });

  it('returns an empty cart for a new session', async () => {
    const cart = await service.getCart(CART);
    expect(cart.items).toEqual([]);
    expect(cart.totals.grandTotal).toBe(0);
  });

  it('adds an item and prices it from the product, not the client', async () => {
    const cart = await service.addItem(CART, { productId: 'a', quantity: 2 });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({
      productId: 'a',
      quantity: 2,
      unitPricePaise: 10_000,
      lineTotalPaise: 20_000,
    });
    expect(cart.totals).toMatchObject({
      subtotal: 20_000,
      tax: 3_600,
      shipping: 14_900,
      grandTotal: 38_500,
    });
  });

  it('merges quantity when the same product is added again', async () => {
    await service.addItem(CART, { productId: 'a', quantity: 2 });
    const cart = await service.addItem(CART, { productId: 'a', quantity: 3 });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].quantity).toBe(5);
  });

  it('refuses to add beyond available stock', async () => {
    await service.addItem(CART, { productId: 'few', quantity: 2 });
    await expect(service.addItem(CART, { productId: 'few', quantity: 1 })).rejects.toMatchObject({
      code: 'QUANTITY_UNAVAILABLE',
      status: 409,
    });
  });

  it('refuses out-of-stock and unknown products', async () => {
    await expect(
      service.addItem(CART, { productId: 'soldout', quantity: 1 }),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(service.addItem(CART, { productId: 'nope', quantity: 1 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('updates quantity and recalculates totals (free shipping over ₹5,000)', async () => {
    await service.addItem(CART, { productId: 'b', quantity: 1 });
    const cart = await service.updateItem(CART, 'b', 2);
    expect(cart.items[0].quantity).toBe(2);
    expect(cart.totals).toMatchObject({
      subtotal: 500_000,
      shipping: 0,
      tax: 90_000,
      grandTotal: 590_000,
    });
  });

  it('rejects updating an item that is not in the cart', async () => {
    await expect(service.updateItem(CART, 'a', 1)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('removes an item idempotently', async () => {
    await service.addItem(CART, { productId: 'a', quantity: 1 });
    await service.addItem(CART, { productId: 'b', quantity: 1 });
    let cart = await service.removeItem(CART, 'a');
    expect(cart.items.map((i) => i.productId)).toEqual(['b']);
    cart = await service.removeItem(CART, 'a');
    expect(cart.items.map((i) => i.productId)).toEqual(['b']);
  });

  it('reconciles the cart when stock drops or products disappear', async () => {
    await service.addItem(CART, { productId: 'a', quantity: 8 });
    await service.addItem(CART, { productId: 'b', quantity: 1 });
    products.products.get('a').stock = 3; // stock fell after adding
    products.products.delete('b'); // product delisted

    const cart = await service.getCart(CART);
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ productId: 'a', quantity: 3, maxQuantity: 3 });
    expect(cart.notices.map((n) => n.type).sort()).toEqual(['QUANTITY_ADJUSTED', 'REMOVED']);
    // the reconciliation is persisted
    expect((await carts.findByCartId(CART)).items).toHaveLength(1);
  });

  it('clears the cart', async () => {
    await service.addItem(CART, { productId: 'a', quantity: 1 });
    const cart = await service.clear(CART);
    expect(cart.items).toEqual([]);
  });
});
