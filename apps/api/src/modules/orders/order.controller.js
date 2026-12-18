import { BaseController } from '../../core/BaseController.js';
import { ValidationError } from '../../core/errors.js';
import { idempotencyKeyHeader } from './order.schemas.js';

export class OrderController extends BaseController {
  #service;

  /** @param {import('./order.service.js').OrderService} orderService */
  constructor(orderService) {
    super();
    this.#service = orderService;
  }

  async place(req, res) {
    const key = idempotencyKeyHeader.safeParse(req.get('Idempotency-Key'));
    if (!key.success) {
      throw new ValidationError(
        'Request validation failed',
        key.error.issues.map((i) => ({
          location: 'headers',
          field: 'Idempotency-Key',
          message: i.message,
        })),
      );
    }

    const { order, replayed } = await this.#service.placeOrder({
      userId: req.user.id,
      cartId: req.cartId,
      idempotencyKey: key.data,
      ...req.validated.body,
    });
    res.set('Idempotent-Replayed', String(replayed));
    if (replayed) return this.ok(res, order);
    res.location(`/api/v1/orders/${order.orderNumber}`);
    return this.created(res, order);
  }

  async getByOrderNumber(req, res) {
    this.ok(
      res,
      await this.#service.getByOrderNumber(req.validated.params.orderNumber, req.user.id),
    );
  }

  async listMine(req, res) {
    this.ok(res, await this.#service.listForUser(req.user.id, req.validated.query));
  }
}
