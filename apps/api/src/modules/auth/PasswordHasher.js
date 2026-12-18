import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const MAX_MEM = 256 * 1024 * 1024; // room to verify older, more memory-hungry hashes

/**
 * OWASP-listed scrypt setting with the same work factor as N=2^17,p=1 but only
 * 16 MiB per hash (128·N·r), so it fits small production instances (512 MB).
 */
export const STRONG_SCRYPT = Object.freeze({ N: 2 ** 14, r: 8, p: 5 });
/** Cheap parameters for the automated test suite only. Never use in production. */
export const TEST_SCRYPT = Object.freeze({ N: 2 ** 10, r: 8, p: 1 });

/** Hashes computed at once; more wait their turn, so a burst of sign-ins can't exhaust memory. */
export const DEFAULT_MAX_CONCURRENT = 2;

/** Tiny FIFO semaphore. */
class Limiter {
  #max;
  #active = 0;
  /** @type {Array<() => void>} */
  #queue = [];

  /** @param {number} max */
  constructor(max) {
    this.#max = max;
  }

  /**
   * @template T
   * @param {() => Promise<T>} task
   * @returns {Promise<T>}
   */
  async run(task) {
    if (this.#active >= this.#max) await new Promise((resolve) => this.#queue.push(resolve));
    this.#active += 1;
    try {
      return await task();
    } finally {
      this.#active -= 1;
      this.#queue.shift()?.();
    }
  }
}

/**
 * Password hashing with scrypt (memory-hard, built into Node: no native add-ons).
 * Hashes are self-describing (`scrypt$N$r$p$salt$hash`), so stored hashes keep
 * verifying after the cost parameters are raised.
 */
export class PasswordHasher {
  #params;
  #limiter;

  /**
   * @param {{ N: number, r: number, p: number }} [params]
   * @param {{ maxConcurrent?: number }} [options]
   */
  constructor(params = STRONG_SCRYPT, { maxConcurrent = DEFAULT_MAX_CONCURRENT } = {}) {
    this.#params = params;
    this.#limiter = new Limiter(maxConcurrent);
  }

  /** @param {Parameters<typeof scryptAsync>} args */
  #scrypt(...args) {
    return this.#limiter.run(() => scryptAsync(...args));
  }

  /** @param {string} password */
  async hash(password) {
    const { N, r, p } = this.#params;
    const salt = randomBytes(16);
    const hash = await this.#scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, {
      N,
      r,
      p,
      maxmem: MAX_MEM,
    });
    return ['scrypt', N, r, p, salt.toString('base64'), hash.toString('base64')].join('$');
  }

  /**
   * Constant-time check of a password against a stored hash.
   * @param {string} password
   * @param {string} stored
   */
  async verify(password, stored) {
    const [algo, N, r, p, saltB64, hashB64] = String(stored).split('$');
    if (algo !== 'scrypt' || !saltB64 || !hashB64) return false;
    const expected = Buffer.from(hashB64, 'base64');
    const actual = await this.#scrypt(
      password.normalize('NFKC'),
      Buffer.from(saltB64, 'base64'),
      expected.length,
      { N: Number(N), r: Number(r), p: Number(p), maxmem: MAX_MEM },
    );
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
