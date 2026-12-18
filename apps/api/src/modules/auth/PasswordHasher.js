import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const MAX_MEM = 256 * 1024 * 1024;

/** OWASP-recommended scrypt cost (~128 MiB, ~350 ms per hash on a laptop). */
export const STRONG_SCRYPT = Object.freeze({ N: 2 ** 17, r: 8, p: 1 });
/** Cheap parameters for the automated test suite only. Never use in production. */
export const TEST_SCRYPT = Object.freeze({ N: 2 ** 10, r: 8, p: 1 });

/**
 * Password hashing with scrypt (memory-hard, built into Node: no native add-ons).
 * Hashes are self-describing (`scrypt$N$r$p$salt$hash`), so stored hashes keep
 * verifying after the cost parameters are raised.
 */
export class PasswordHasher {
  #params;

  /** @param {{ N: number, r: number, p: number }} [params] */
  constructor(params = STRONG_SCRYPT) {
    this.#params = params;
  }

  /** @param {string} password */
  async hash(password) {
    const { N, r, p } = this.#params;
    const salt = randomBytes(16);
    const hash = await scryptAsync(password.normalize('NFKC'), salt, KEY_LENGTH, {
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
    const actual = await scryptAsync(
      password.normalize('NFKC'),
      Buffer.from(saltB64, 'base64'),
      expected.length,
      { N: Number(N), r: Number(r), p: Number(p), maxmem: MAX_MEM },
    );
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
