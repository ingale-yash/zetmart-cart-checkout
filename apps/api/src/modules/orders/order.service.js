import { PAYMENT_METHOD } from '@zetmart/shared';
import {
  BadRequestError,
  ConflictError,
  InsufficientStockError,
  NotFoundError,
} from '../../core/errors.js';
import { generateOrderNumber } from './orderNumber.js';

const MAX_ORDER_NUMBER_ATTEMPTS = 3;

/** @param {any} err @param {string} field */
const isDuplicateKeyOn = (err, field) =>
  err?.code === 11000 && Boolean(err.keyPattern?.[field] ?? err.keyValue?.[field]);

/**
 * Public representation of an order (internal keys such as the session id and
 * idempotency key are never exposed).
 * @param {any} o lean order document
 */
export function toOrderDTO(o) {
  return {
    orderNumber: o.orderNumber,
    status: o.status,
    placedAt: o.createdAt,
    paymentMethod: o.paymentMethod,
    currency: o.currency,
    taxRate: o.taxRate,
    customer: { ...o.customer },
    shippingAddress: { ...o.shippingAddress },
    notes: o.notes ?? null,
    items: o.items.map((i) => ({
      productId: String(i.product),
      sku: i.sku,
      slug: i.slug,
      name: i.name,
      image: i.image,
      unit: i.unit,
      unitPricePaise: i.unitPricePaise,
      quantity: i.quantity,
      lineTotalPaise: i.lineTotalPaise,
    })),
    totals: { ...o.totals },
  };
}

/**
 * Converts a cart into an order atomically: stock reservation, order creation
 * and cart clearing all succeed or all roll back (MongoDB transaction).
 */
export class OrderService {
  #orders;
  #carts;
  #products;
  #pricing;
  #runInTransaction;

  /**
   * @param {{
   *   orderRepository: import('./order.repository.js').OrderRepository,
   *   cartRepository: import('../cart/cart.repository.js').CartRepository,
   *   productRepository: import('../products/product.repository.js').ProductRepository,
   *   pricingCalculator: import('@zetmart/shared').PricingCalculator,
   *   runInTransaction: <T>(work: (session: import('mongoose').ClientSession) => Promise<T>) => Promise<T>,
   * }} deps
   */
  constructor({
    orderRepository,
    cartRepository,
    productRepository,
    pricingCalculator,
    runInTransaction,
  }) {
    this.#orders = orderRepository;
    this.#carts = cartRepository;
    this.#products = productRepository;
    this.#pricing = pricingCalculator;
    this.#runInTransaction = runInTransaction;
  }

  /**
   * Place an order from the signed-in user's cart.
   * @param {{ userId: string, cartId: string, idempotencyKey: string, customer: object, shippingAddress: object,
   *   notes?: string, expectedGrandTotalPaise?: number }} input
   * @returns {Promise<{ order: ReturnType<typeof toOrderDTO>, replayed: boolean }>}
   */
  async placeOrder(input) {
    const replay = await this.#findReplay(input.idempotencyKey, input.cartId);
    if (replay) return replay;

    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.#runInTransaction((session) => this.#createOrder(input, session));
      } catch (err) {
        // A concurrent request with the same key won the race: return its order.
        if (isDuplicateKeyOn(err, 'idempotencyKey')) {
          const raced = await this.#findReplay(input.idempotencyKey, input.cartId);
          if (raced) return raced;
        }
        // Astronomically unlikely order-number collision: retry with a new number.
        if (isDuplicateKeyOn(err, 'orderNumber') && attempt < MAX_ORDER_NUMBER_ATTEMPTS) continue;
        throw err;
      }
    }
  }

  /**
   * @param {string} orderNumber
   * @param {string} userId the requesting account; orders are private to it
   */
  async getByOrderNumber(orderNumber, userId) {
    const order = await this.#orders.findByOrderNumber(orderNumber);
    // 404 (not 403) for other accounts' orders so order numbers cannot be probed.
    if (!order || String(order.user) !== userId) throw new NotFoundError('Order');
    return toOrderDTO(order);
  }

  /**
   * The user's order history, newest first.
   * @param {string} userId
   * @param {{ page: number, limit: number }} paging
   */
  async listForUser(userId, { page, limit }) {
    const { items, total } = await this.#orders.findByUser(userId, { page, limit });
    return {
      items: items.map(toOrderDTO),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async #findReplay(idempotencyKey, cartId, session) {
    const existing = await this.#orders.findByIdempotencyKey(idempotencyKey, { session });
    if (!existing) return null;
    if (existing.sessionId !== cartId) {
      throw new ConflictError(
        'This Idempotency-Key was already used for a different request',
        'IDEMPOTENCY_KEY_REUSED',
      );
    }
    return { order: toOrderDTO(existing), replayed: true };
  }

  /**
   * Runs inside a transaction; any throw rolls everything back.
   * @returns {Promise<{ order: ReturnType<typeof toOrderDTO>, replayed: boolean }>}
   */
  async #createOrder(
    { userId, cartId, idempotencyKey, customer, shippingAddress, notes, expectedGrandTotalPaise },
    session,
  ) {
    // Re-check inside the transaction: if a concurrent request with the same key
    // committed first, this (retried) transaction sees it and replays it.
    const replay = await this.#findReplay(idempotencyKey, cartId, session);
    if (replay) return replay;

    const cart = await this.#carts.findByCartId(cartId, { session });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestError('Your cart is empty', 'EMPTY_CART');
    }

    const products = await this.#products.findManyByIds(
      cart.items.map((i) => i.product),
      { session },
    );
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const unavailable = [];
    const lines = cart.items.map((item) => {
      const product = byId.get(String(item.product));
      if (!product || !product.isActive) {
        unavailable.push({
          productId: String(item.product),
          name: product?.name ?? 'Unknown product',
          requested: item.quantity,
          available: 0,
        });
        return null;
      }
      if (product.stock < item.quantity) {
        unavailable.push({
          productId: String(product._id),
          name: product.name,
          requested: item.quantity,
          available: product.stock,
        });
      }
      return { product, quantity: item.quantity };
    });
    if (unavailable.length) throw new InsufficientStockError(unavailable);

    const totals = this.#pricing.calculate(
      lines.map((l) => ({ unitPricePaise: l.product.pricePaise, quantity: l.quantity })),
    );
    if (expectedGrandTotalPaise !== undefined && expectedGrandTotalPaise !== totals.grandTotal) {
      throw new ConflictError(
        'Prices in your cart have changed. Please review your cart before placing the order.',
        'PRICE_CHANGED',
        { expectedGrandTotalPaise, actualGrandTotalPaise: totals.grandTotal },
      );
    }

    // Atomic conditional decrement guards against concurrent buyers of the same stock.
    for (const { product, quantity } of lines) {
      const reserved = await this.#products.decrementStock(product._id, quantity, { session });
      if (!reserved) {
        throw new InsufficientStockError([
          { productId: String(product._id), name: product.name, requested: quantity, available: 0 },
        ]);
      }
    }

    const order = await this.#orders.create(
      {
        orderNumber: generateOrderNumber(),
        idempotencyKey,
        user: userId,
        sessionId: cartId,
        items: lines.map(({ product, quantity }) => ({
          product: product._id,
          sku: product.sku,
          slug: product.slug,
          name: product.name,
          image: product.images?.[0] ?? null,
          unit: product.unit,
          unitPricePaise: product.pricePaise,
          quantity,
          lineTotalPaise: this.#pricing.lineTotal(product.pricePaise, quantity),
        })),
        customer,
        shippingAddress,
        notes,
        totals: {
          itemCount: totals.itemCount,
          subtotal: totals.subtotal,
          tax: totals.tax,
          shipping: totals.shipping,
          grandTotal: totals.grandTotal,
        },
        taxRate: this.#pricing.config.taxRate,
        paymentMethod: PAYMENT_METHOD,
      },
      { session },
    );

    await this.#carts.clear(cartId, { session });
    return { order: toOrderDTO(order), replayed: false };
  }
}
