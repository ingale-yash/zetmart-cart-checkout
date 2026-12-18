import { BaseRepository } from '../../core/BaseRepository.js';
import { Product } from './product.model.js';

const SORTS = Object.freeze({
  relevance: { rating: -1, _id: 1 },
  price_asc: { pricePaise: 1, _id: 1 },
  price_desc: { pricePaise: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  rating: { rating: -1, reviewCount: -1, _id: 1 },
});

/** Escape user input for safe use inside a RegExp. */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class ProductRepository extends BaseRepository {
  constructor(model = Product) {
    super(model);
  }

  /**
   * Paginated, filtered catalogue search.
   * @param {{ search?: string, category?: string, sort: keyof typeof SORTS, page: number, limit: number }} query
   */
  async search({ search, category, sort, page, limit }) {
    const filter = { isActive: true };
    if (category) filter.category = category;
    if (search) {
      // Case-insensitive partial match keeps search forgiving for short terms
      // like "drill" or "M8", which $text would not match as prefixes.
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { brand: rx }, { sku: rx }, { category: rx }];
    }

    const [items, total] = await Promise.all([
      this.model
        .find(filter)
        .sort(SORTS[sort] ?? SORTS.relevance)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return { items, total };
  }

  /** @param {string} slug */
  findActiveBySlug(slug) {
    return this.model.findOne({ slug, isActive: true }).lean().exec();
  }

  /**
   * @param {string[]} ids
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  findManyByIds(ids, { session } = {}) {
    return this.model
      .find({ _id: { $in: ids } })
      .session(session ?? null)
      .lean()
      .exec();
  }

  /** Category list with product counts. */
  categoryCounts() {
    return this.model
      .aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
        { $sort: { name: 1 } },
      ])
      .exec();
  }

  /**
   * Atomically reserve stock: only succeeds if enough units remain.
   * @returns {Promise<boolean>} true if stock was decremented
   */
  async decrementStock(productId, quantity, { session } = {}) {
    const result = await this.model
      .updateOne(
        { _id: productId, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { session },
      )
      .exec();
    return result.modifiedCount === 1;
  }
}

export const PRODUCT_SORTS = Object.freeze(Object.keys(SORTS));
