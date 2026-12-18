import { BaseRepository } from '../../core/BaseRepository.js';
import { Session } from './session.model.js';

export class SessionRepository extends BaseRepository {
  constructor(model = Session) {
    super(model);
  }

  /**
   * Unexpired session with its user (lean).
   * @param {string} tokenHash
   */
  findActiveWithUser(tokenHash) {
    return this.model
      .findOne({ tokenHash, expiresAt: { $gt: new Date() } })
      .populate('user', 'name email')
      .lean()
      .exec();
  }

  /** @param {string} tokenHash */
  deleteByTokenHash(tokenHash) {
    return this.model.deleteOne({ tokenHash }).exec();
  }
}
