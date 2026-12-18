/**
 * Generic data-access layer over a Mongoose model. Concrete repositories extend
 * this and add domain-specific queries, keeping persistence details out of the
 * service layer.
 */
export class BaseRepository {
  /** @type {import('mongoose').Model<any>} */
  #model;

  /** @param {import('mongoose').Model<any>} model */
  constructor(model) {
    if (new.target === BaseRepository) {
      throw new TypeError('BaseRepository is abstract; extend it instead');
    }
    this.#model = model;
  }

  /** @protected */
  get model() {
    return this.#model;
  }

  /**
   * @param {string} id
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  findById(id, { session } = {}) {
    return this.#model
      .findById(id)
      .session(session ?? null)
      .lean()
      .exec();
  }

  /**
   * @param {object} filter
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  findOne(filter, { session } = {}) {
    return this.#model
      .findOne(filter)
      .session(session ?? null)
      .lean()
      .exec();
  }

  /** @param {object} filter */
  count(filter = {}) {
    return this.#model.countDocuments(filter).exec();
  }

  /**
   * @param {object} data
   * @param {{ session?: import('mongoose').ClientSession }} [options]
   */
  async create(data, { session } = {}) {
    const [doc] = await this.#model.create([data], { session });
    return doc.toObject();
  }
}
