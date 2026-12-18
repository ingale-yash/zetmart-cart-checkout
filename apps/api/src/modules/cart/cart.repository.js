import { BaseRepository } from '../../core/BaseRepository.js';
import { CART_TTL_MS } from '../../middleware/cartSession.js';
import { Cart } from './cart.model.js';

export class CartRepository extends BaseRepository {
  constructor(model = Cart) {
    super(model);
  }

  /**
   * @param {string} cartId
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  findByCartId(cartId, { session } = {}) {
    return this.findOne({ cartId }, { session });
  }

  /**
   * Replace the cart's items (creating the cart if needed) and slide its expiry.
   * @param {string} cartId
   * @param {Array<{ product: any, quantity: number, addedAt?: Date }>} items
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  saveItems(cartId, items, { session } = {}) {
    return this.model
      .findOneAndUpdate(
        { cartId },
        { $set: { items, expiresAt: new Date(Date.now() + CART_TTL_MS) } },
        {
          upsert: true,
          returnDocument: 'after',
          session,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      )
      .lean()
      .exec();
  }

  /**
   * @param {string} cartId
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  clear(cartId, { session } = {}) {
    return this.model.updateOne({ cartId }, { $set: { items: [] } }, { session }).exec();
  }
}
