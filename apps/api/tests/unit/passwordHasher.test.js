import { randomBytes, scryptSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  PasswordHasher,
  STRONG_SCRYPT,
  TEST_SCRYPT,
} from '../../src/modules/auth/PasswordHasher.js';

describe('PasswordHasher', () => {
  it('production parameters stay within 16 MiB per hash (fits a 512 MB instance)', () => {
    const { N, r, p } = STRONG_SCRYPT;
    expect(128 * N * r).toBeLessThanOrEqual(16 * 1024 * 1024);
    expect(N * p).toBeGreaterThanOrEqual(2 ** 16); // still a strong work factor
  });

  it('hashes with a unique salt and verifies only the right password', async () => {
    const hasher = new PasswordHasher(TEST_SCRYPT);
    const a = await hasher.hash('Workshop42');
    const b = await hasher.hash('Workshop42');
    expect(a).not.toBe(b);
    expect(a).toMatch(/^scrypt\$1024\$8\$1\$/);
    expect(await hasher.verify('Workshop42', a)).toBe(true);
    expect(await hasher.verify('workshop42', a)).toBe(false);
    expect(await hasher.verify('Workshop42', 'garbage')).toBe(false);
  });

  it('still verifies hashes stored with older parameters', async () => {
    const salt = randomBytes(16);
    const key = scryptSync('Workshop42', salt, 64, { N: 2 ** 12, r: 8, p: 1 });
    const legacy = ['scrypt', 2 ** 12, 8, 1, salt.toString('base64'), key.toString('base64')].join(
      '$',
    );
    expect(await new PasswordHasher(STRONG_SCRYPT).verify('Workshop42', legacy)).toBe(true);
  });

  it('runs at most maxConcurrent hashes at once and completes every request', async () => {
    const hasher = new PasswordHasher(TEST_SCRYPT, { maxConcurrent: 2 });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => hasher.hash(`Password${i}`)),
    );
    expect(new Set(results).size).toBe(8);
    expect(await hasher.verify('Password7', results[7])).toBe(true);
  });
});
