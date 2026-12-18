import { BaseRepository } from '../../core/BaseRepository.js';
import { Order } from './order.model.js';

export class OrderRepository extends BaseRepository {
  constructor(model = Order) {
    super(model);
  }

  /**
   * @param {string} idempotencyKey
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  findByIdempotencyKey(idempotencyKey, { session } = {}) {
    return this.findOne({ idempotencyKey }, { session });
  }

  /** @param {string} orderNumber */
  findByOrderNumber(orderNumber) {
    return this.findOne({ orderNumber });
  }

  /**
   * A user's orders, newest first.
   * @param {string} userId
   * @param {{ page: number, limit: number }} paging
   */
  async findByUser(userId, { page, limit }) {
    const filter = { user: userId };
    const [items, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items, total };
  }
}
