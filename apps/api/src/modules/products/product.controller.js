import { BaseController } from '../../core/BaseController.js';

export class ProductController extends BaseController {
  #service;

  /** @param {import('./product.service.js').ProductService} productService */
  constructor(productService) {
    super();
    this.#service = productService;
  }

  async list(req, res) {
    this.ok(res, await this.#service.list(req.validated.query));
  }

  async categories(_req, res) {
    this.ok(res, await this.#service.categories());
  }

  async getBySlug(req, res) {
    this.ok(res, await this.#service.getBySlug(req.validated.params.slug));
  }
}
