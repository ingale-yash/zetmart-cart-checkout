import { BaseRepository } from '../../core/BaseRepository.js';
import { User } from './user.model.js';

export class UserRepository extends BaseRepository {
  constructor(model = User) {
    super(model);
  }

  /**
   * Includes the password hash (excluded by default) for credential checks.
   * @param {string} email already normalised (lower-case)
   */
  findByEmailWithPassword(email) {
    return this.model.findOne({ email }).select('+passwordHash').lean().exec();
  }
}
