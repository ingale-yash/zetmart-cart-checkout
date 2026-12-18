import { NotFoundError } from '../../core/errors.js';

/**
 * Shape a product document into the public API representation.
 * @param {any} p lean product document
 */
export function toProductDTO(p) {
  return {
    id: String(p._id),
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    description: p.description,
    highlights: p.highlights ?? [],
    pricePaise: p.pricePaise,
    mrpPaise: p.mrpPaise,
    discountPercent:
      p.mrpPaise > p.pricePaise ? Math.round(((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100) : 0,
    stock: p.stock,
    inStock: p.stock > 0,
    unit: p.unit,
    specs: p.specs ?? [],
    images: p.images ?? [],
    rating: p.rating,
    reviewCount: p.reviewCount,
  };
}

export class ProductService {
  #products;

  /** @param {import('./product.repository.js').ProductRepository} productRepository */
  constructor(productRepository) {
    this.#products = productRepository;
  }

  /** @param {{ search?: string, category?: string, sort: string, page: number, limit: number }} query */
  async list(query) {
    const { items, total } = await this.#products.search(query);
    return {
      items: items.map(toProductDTO),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  /** @param {string} slug */
  async getBySlug(slug) {
    const product = await this.#products.findActiveBySlug(slug);
    if (!product) throw new NotFoundError('Product');
    return toProductDTO(product);
  }

  categories() {
    return this.#products.categoryCounts();
  }
}
