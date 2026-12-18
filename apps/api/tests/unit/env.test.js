import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';

describe('loadEnv', () => {
  it('uses safe defaults for local development', () => {
    const env = loadEnv({});
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      TRUST_PROXY: 1,
      AUTH_RATE_LIMIT_PER_MIN: 10,
      isProduction: false,
    });
    expect(env.MONGODB_URI).toBeUndefined(); // → embedded dev database
  });

  it('refuses to start in production without a database URL', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/MONGODB_URI: is required/);
  });

  it('accepts a production config behind two proxies', () => {
    const env = loadEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.net/zetmart',
      TRUST_PROXY: '2',
      CORS_ORIGIN: 'https://a.example, https://b.example',
    });
    expect(env.isProduction).toBe(true);
    expect(env.TRUST_PROXY).toBe(2);
    expect(env.CORS_ORIGIN).toEqual(['https://a.example', 'https://b.example']);
  });

  it('rejects invalid values with a clear message', () => {
    expect(() => loadEnv({ PORT: 'abc' })).toThrow(/Invalid environment configuration: PORT/);
  });
});
