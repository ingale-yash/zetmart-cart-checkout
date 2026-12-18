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
}
