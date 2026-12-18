import { createHash, randomBytes } from 'node:crypto';
import { ConflictError, UnauthorizedError } from '../../core/errors.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

/** Cart key for a signed-in user (guest carts are keyed by a random UUID). */
export const userCartId = (userId) => `user:${userId}`;

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** @param {{ _id: any, name: string, email: string }} user */
export const toUserDTO = (user) => ({ id: String(user._id), name: user.name, email: user.email });

/**
 * Accounts and login sessions. Sessions are opaque random tokens; only their
 * SHA-256 hash is stored, and signing out deletes the session server-side.
 */
export class AuthService {
  #users;
  #sessions;
  #carts;
  #hasher;
  /** @type {Promise<string> | null} */
  #dummyHash = null;

  /**
   * @param {{
   *   userRepository: import('./user.repository.js').UserRepository,
   *   sessionRepository: import('./session.repository.js').SessionRepository,
   *   cartService: import('../cart/cart.service.js').CartService,
   *   passwordHasher: import('./PasswordHasher.js').PasswordHasher,
   * }} deps
   */
  constructor({ userRepository, sessionRepository, cartService, passwordHasher }) {
    this.#users = userRepository;
    this.#sessions = sessionRepository;
    this.#carts = cartService;
    this.#hasher = passwordHasher;
  }

  /**
   * Create an account and sign it in. The visitor's guest cart moves into the account.
   * @param {{ name: string, email: string, password: string }} input
   * @param {{ guestCartId?: string | null }} [context]
   */
  async register({ name, email, password }, { guestCartId } = {}) {
    const passwordHash = await this.#hasher.hash(password);
    let user;
    try {
      user = await this.#users.create({ name, email, passwordHash });
    } catch (err) {
      if (err?.code === 11000) {
        throw new ConflictError('An account with this email already exists', 'EMAIL_TAKEN');
      }
      throw err;
    }
    return this.#startSession(user, guestCartId);
  }

  /**
   * @param {{ email: string, password: string }} input
   * @param {{ guestCartId?: string | null }} [context]
   */
  async login({ email, password }, { guestCartId } = {}) {
    const user = await this.#users.findByEmailWithPassword(email);
    // Always run a hash comparison so response time does not reveal whether the email exists.
    const valid = await this.#hasher.verify(password, user?.passwordHash ?? (await this.#dummy()));
    if (!user || !valid) {
      throw new UnauthorizedError('Incorrect email or password', 'INVALID_CREDENTIALS');
    }
    return this.#startSession(user, guestCartId);
  }

  /** @param {string | undefined} token */
  async logout(token) {
    if (typeof token === 'string' && TOKEN_RE.test(token)) {
      await this.#sessions.deleteByTokenHash(sha256(token));
    }
  }

  /**
   * The signed-in user for a session token, or null if it is missing, invalid or expired.
   * @param {string} token
   */
  async resolveSession(token) {
    if (!TOKEN_RE.test(token)) return null;
    const session = await this.#sessions.findActiveWithUser(sha256(token));
    return session?.user ? toUserDTO(session.user) : null;
  }

  async #startSession(user, guestCartId) {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.#sessions.create({ tokenHash: sha256(token), user: user._id, expiresAt });
    if (guestCartId) await this.#carts.mergeCarts(guestCartId, userCartId(user._id));
    return { token, expiresAt, user: toUserDTO(user) };
  }

  #dummy() {
    this.#dummyHash ??= this.#hasher.hash(randomBytes(16).toString('hex'));
    return this.#dummyHash;
  }
}
