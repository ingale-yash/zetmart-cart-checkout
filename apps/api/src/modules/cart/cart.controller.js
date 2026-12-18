import { BaseController } from '../../core/BaseController.js';

export class CartController extends BaseController {
  #service;

  /** @param {import('./cart.service.js').CartService} cartService */
  constructor(cartService) {
    super();
    this.#service = cartService;
  }

  async get(req, res) {
    this.ok(res, await this.#service.getCart(req.cartId));
  }

  async addItem(req, res) {
    this.ok(res, await this.#service.addItem(req.cartId, req.validated.body));
  }

  async updateItem(req, res) {
    const { productId } = req.validated.params;
    this.ok(
      res,
      await this.#service.updateItem(req.cartId, productId, req.validated.body.quantity),
    );
  }

  async removeItem(req, res) {
    this.ok(res, await this.#service.removeItem(req.cartId, req.validated.params.productId));
  }

  async clear(req, res) {
    this.ok(res, await this.#service.clear(req.cartId));
  }
}
