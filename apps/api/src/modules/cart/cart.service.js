import { MAX_CART_LINES, MAX_QTY_PER_LINE } from '@zetmart/shared';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors.js';

/**
 * Cart business logic. The cart is re-priced from live product data on every
 * read, and quantities are reconciled against current stock so the customer
 * always sees what they can actually buy.
 */
export class CartService {
  #carts;
  #products;
  #pricing;

  /**
   * @param {import('./cart.repository.js').CartRepository} cartRepository
   * @param {import('../products/product.repository.js').ProductRepository} productRepository
   * @param {import('@zetmart/shared').PricingCalculator} pricingCalculator
   */
  constructor(cartRepository, productRepository, pricingCalculator) {
    this.#carts = cartRepository;
    this.#products = productRepository;
    this.#pricing = pricingCalculator;
  }

  /** Highest quantity a customer may hold for a product right now. */
  static maxQuantityFor(product) {
    return Math.max(0, Math.min(product.stock, MAX_QTY_PER_LINE));
  }

  /**
   * Current cart with priced lines and totals. Lines whose product vanished or
   * sold out are dropped, and over-stock quantities are clamped. Each change is
   * reported in `notices` and persisted.
   * @param {string} cartId
   */
  async getCart(cartId) {
    const cart = await this.#carts.findByCartId(cartId);
    const items = cart?.items ?? [];
    const { lines, notices, reconciledItems, changed } = await this.#reconcile(items);
    if (changed) await this.#carts.saveItems(cartId, reconciledItems);
    return this.#toDTO(lines, notices);
  }

  /**
   * @param {string} cartId
   * @param {{ productId: string, quantity: number }} input
   */
  async addItem(cartId, { productId, quantity }) {
    const product = await this.#requireActiveProduct(productId);
    const cart = await this.#carts.findByCartId(cartId);
    const items = [...(cart?.items ?? [])];
    const index = items.findIndex((i) => String(i.product) === productId);
    const current = index >= 0 ? items[index].quantity : 0;
    const max = CartService.maxQuantityFor(product);

    if (max === 0) {
      throw new ConflictError(`${product.name} is out of stock`, 'OUT_OF_STOCK', { productId });
    }
    if (current + quantity > max) {
      const remaining = Math.max(0, max - current);
      throw new ConflictError(
        remaining === 0
          ? `You already have the maximum available quantity (${max}) of ${product.name} in your cart`
          : `Only ${remaining} more unit(s) of ${product.name} can be added`,
        'QUANTITY_UNAVAILABLE',
        { productId, maxQuantity: max, inCart: current },
      );
    }

    if (index >= 0) {
      items[index] = { ...items[index], quantity: current + quantity };
    } else {
      if (items.length >= MAX_CART_LINES) {
        throw new BadRequestError(
          `A cart can hold at most ${MAX_CART_LINES} different products`,
          'CART_FULL',
        );
      }
      items.push({ product: product._id, quantity, addedAt: new Date() });
    }

    await this.#carts.saveItems(cartId, items);
    return this.getCart(cartId);
  }

  /**
   * @param {string} cartId
   * @param {string} productId
   * @param {number} quantity
   */
  async updateItem(cartId, productId, quantity) {
    const cart = await this.#carts.findByCartId(cartId);
    const items = [...(cart?.items ?? [])];
    const index = items.findIndex((i) => String(i.product) === productId);
    if (index < 0) throw new NotFoundError('Cart item');

    const product = await this.#requireActiveProduct(productId);
    const max = CartService.maxQuantityFor(product);
    if (quantity > max) {
      throw new ConflictError(
        max === 0
          ? `${product.name} is out of stock`
          : `Only ${max} unit(s) of ${product.name} are available`,
        max === 0 ? 'OUT_OF_STOCK' : 'QUANTITY_UNAVAILABLE',
        { productId, maxQuantity: max },
      );
    }

    items[index] = { ...items[index], quantity };
    await this.#carts.saveItems(cartId, items);
    return this.getCart(cartId);
  }

  /**
   * Idempotent: removing a product that is not in the cart is a no-op.
   * @param {string} cartId
   * @param {string} productId
   */
  async removeItem(cartId, productId) {
    const cart = await this.#carts.findByCartId(cartId);
    const items = (cart?.items ?? []).filter((i) => String(i.product) !== productId);
    if (cart && items.length !== cart.items.length) await this.#carts.saveItems(cartId, items);
    return this.getCart(cartId);
  }

  /** @param {string} cartId */
  async clear(cartId) {
    await this.#carts.clear(cartId);
    return this.getCart(cartId);
  }

  /**
   * Move a guest cart into another cart (used when a visitor signs in).
   * Quantities of the same product are added together, then clamped to what is
   * in stock; unavailable products are dropped. The guest cart is emptied.
   * @param {string} fromCartId
   * @param {string} toCartId
   */
  async mergeCarts(fromCartId, toCartId) {
    if (fromCartId === toCartId) return;
    const from = await this.#carts.findByCartId(fromCartId);
    if (!from?.items?.length) return;
    const to = await this.#carts.findByCartId(toCartId);

    // Keep the account's existing lines first, then new lines in the order they were added.
    const merged = new Map();
    for (const item of [...(to?.items ?? []), ...from.items]) {
      const key = String(item.product);
      const prev = merged.get(key);
      merged.set(key, {
        product: item.product,
        quantity: (prev?.quantity ?? 0) + item.quantity,
        addedAt: prev?.addedAt ?? item.addedAt ?? new Date(),
      });
    }

    const products = await this.#products.findManyByIds([...merged.keys()]);
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const items = [];
    for (const [key, item] of merged) {
      const product = byId.get(key);
      const max = product?.isActive ? CartService.maxQuantityFor(product) : 0;
      if (max > 0) items.push({ ...item, quantity: Math.min(item.quantity, max) });
    }

    await this.#carts.saveItems(toCartId, items.slice(0, MAX_CART_LINES));
    await this.#carts.clear(fromCartId);
  }

  async #requireActiveProduct(productId) {
    const product = await this.#products.findById(productId);
    if (!product || !product.isActive) throw new NotFoundError('Product');
    return product;
  }

  /**
   * Join cart items with live products and reconcile against stock.
   * @param {Array<{ product: any, quantity: number, addedAt?: Date }>} items
   */
  async #reconcile(items) {
    if (!items.length) return { lines: [], notices: [], reconciledItems: [], changed: false };

    const products = await this.#products.findManyByIds(items.map((i) => i.product));
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const lines = [];
    const notices = [];
    const reconciledItems = [];
    let changed = false;

    for (const item of items) {
      const product = byId.get(String(item.product));
      if (!product || !product.isActive) {
        changed = true;
        notices.push({
          type: 'REMOVED',
          message: 'An item in your cart is no longer available and was removed.',
        });
        continue;
      }
      const max = CartService.maxQuantityFor(product);
      if (max === 0) {
        changed = true;
        notices.push({
          type: 'OUT_OF_STOCK',
          productId: String(product._id),
          message: `${product.name} is now out of stock and was removed from your cart.`,
        });
        continue;
      }
      let quantity = item.quantity;
      if (quantity > max) {
        changed = true;
        quantity = max;
        notices.push({
          type: 'QUANTITY_ADJUSTED',
          productId: String(product._id),
          message: `Only ${max} unit(s) of ${product.name} are available; your quantity was updated.`,
        });
      }
      reconciledItems.push({ ...item, quantity });
      lines.push({ product, quantity, maxQuantity: max });
    }
    return { lines, notices, reconciledItems, changed };
  }

  #toDTO(lines, notices) {
    const items = lines.map(({ product, quantity, maxQuantity }) => ({
      productId: String(product._id),
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      image: product.images?.[0] ?? null,
      unit: product.unit,
      unitPricePaise: product.pricePaise,
      mrpPaise: product.mrpPaise,
      quantity,
      maxQuantity,
      lineTotalPaise: this.#pricing.lineTotal(product.pricePaise, quantity),
    }));
    const totals = this.#pricing.calculate(
      items.map((i) => ({ unitPricePaise: i.unitPricePaise, quantity: i.quantity })),
    );
    return { items, totals, notices };
  }
}
