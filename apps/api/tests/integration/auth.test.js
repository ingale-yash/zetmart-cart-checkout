import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { User } from '../../src/modules/auth/user.model.js';
import { Session } from '../../src/modules/auth/session.model.js';
import { Cart } from '../../src/modules/cart/cart.model.js';
import {
  SLUGS,
  TEST_PASSWORD,
  newAccount,
  productIdOf,
  resetAndSeed,
  startTestDb,
  testEnv,
} from '../helpers/testDb.js';

let db;
let app;
const ids = {};

const cookieNamed = (res, name) =>
  (res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${name}=`));

const cartLines = (res) =>
  Object.fromEntries(res.body.data.items.map((i) => [i.productId, i.quantity]));

beforeAll(async () => {
  db = await startTestDb();
  app = createApp({ env: testEnv() });
});
afterAll(() => db.disconnect());

beforeEach(async () => {
  await resetAndSeed();
  for (const [key, slug] of Object.entries(SLUGS)) ids[key] = await productIdOf(slug);
});

describe('POST /api/v1/auth/register', () => {
  it('creates an account, signs it in with a secure session cookie', async () => {
    const agent = request.agent(app);
    const account = newAccount({ email: '  Asha.Rao@Example.COM ' });
    const res = await agent.post('/api/v1/auth/register').send(account).expect(201);

    expect(res.body.data.user).toEqual({
      id: expect.stringMatching(/^[a-f0-9]{24}$/),
      name: 'Asha Rao',
      email: 'asha.rao@example.com',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const cookie = cookieNamed(res, 'sid');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api/);

    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.user.email).toBe('asha.rao@example.com');
  });

  it('stores only a salted scrypt hash of the password', async () => {
    const account = newAccount();
    await request(app).post('/api/v1/auth/register').send(account).expect(201);
    await request(app)
      .post('/api/v1/auth/register')
      .send({ ...account, email: `twin.${account.email}` })
      .expect(201);

    const [a, b] = await User.find().select('+passwordHash').lean();
    expect(a.passwordHash).toMatch(/^scrypt\$\d+\$\d+\$\d+\$[^$]+\$[^$]+$/);
    expect(a.passwordHash).not.toContain(TEST_PASSWORD);
    expect(a.passwordHash).not.toBe(b.passwordHash); // unique salt per user
  });

  it('rejects a duplicate email (case-insensitive) with 409 EMAIL_TAKEN', async () => {
    const account = newAccount();
    await request(app).post('/api/v1/auth/register').send(account).expect(201);
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...account, email: account.email.toUpperCase() })
      .expect(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await User.countDocuments()).toBe(1);
  });

  it('validates name, email and password strength', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' })
      .expect(400);
    // Every problem is reported; the first per field is the most relevant one.
    const fields = {};
    for (const d of res.body.error.details) fields[d.field] ??= d.message;
    expect(fields).toMatchObject({
      name: 'Full name is required',
      email: 'Enter a valid email address',
      password: 'Password must be at least 8 characters',
    });

    const noDigit = await request(app)
      .post('/api/v1/auth/register')
      .send(newAccount({ password: 'onlyletters' }))
      .expect(400);
    expect(noDigit.body.error.details[0].message).toBe('Password must contain a number');
  });

  it('rejects unknown fields (no mass assignment, e.g. passwordHash or role)', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ ...newAccount(), role: 'admin' })
      .expect(400);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('signs in with the correct password', async () => {
    const account = newAccount();
    await request(app).post('/api/v1/auth/register').send(account).expect(201);

    const agent = request.agent(app);
    const res = await agent
      .post('/api/v1/auth/login')
      .send({ email: account.email.toUpperCase(), password: account.password })
      .expect(200);
    expect(res.body.data.user.email).toBe(account.email);
    expect(cookieNamed(res, 'sid')).toBeTruthy();
    expect((await agent.get('/api/v1/auth/me')).body.data.user.email).toBe(account.email);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const account = newAccount();
    await request(app).post('/api/v1/auth/register').send(account).expect(201);

    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: account.email, password: 'Wrong-pass-1' })
      .expect(401);
    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'Wrong-pass-1' })
      .expect(401);

    expect(wrongPassword.body.error).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Incorrect email or password',
    });
    expect(unknownEmail.body.error.code).toBe(wrongPassword.body.error.code);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
    expect(cookieNamed(wrongPassword, 'sid')).toBeUndefined();
  });

  it('is rate limited against brute force (429)', async () => {
    const limited = createApp({ env: testEnv({ AUTH_RATE_LIMIT_PER_MIN: '3' }) });
    const attempt = () =>
      request(limited)
        .post('/api/v1/auth/login')
        .send({ email: 'victim@example.com', password: 'guess-123' });
    for (let i = 0; i < 3; i += 1) await attempt().expect(401);
    const res = await attempt().expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('sessions', () => {
  it('reports guests as { user: null } rather than an error', async () => {
    const res = await request(app).get('/api/v1/auth/me').expect(200);
    expect(res.body.data).toEqual({ user: null });
  });

  it('sign-out revokes the session server-side', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/v1/auth/register').send(newAccount()).expect(201);
    const stolenCookie = cookieNamed(reg, 'sid').split(';')[0];
    expect(await Session.countDocuments()).toBe(1);

    await agent.post('/api/v1/auth/logout').expect(200);
    expect(await Session.countDocuments()).toBe(0);
    expect((await agent.get('/api/v1/auth/me')).body.data.user).toBeNull();

    // Even a copy of the old cookie no longer works.
    const replay = await request(app).get('/api/v1/auth/me').set('Cookie', stolenCookie);
    expect(replay.body.data.user).toBeNull();
  });

  it('treats forged, malformed and expired tokens as a guest', async () => {
    for (const token of ['forged', 'A'.repeat(43), '../../etc/passwd']) {
      const res = await request(app).get('/api/v1/auth/me').set('Cookie', `sid=${token}`);
      expect(res.body.data.user).toBeNull();
    }

    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send(newAccount()).expect(201);
    await Session.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await agent.get('/api/v1/auth/me')).body.data.user).toBeNull();
  });

  it('only stores a hash of the session token', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newAccount()).expect(201);
    const token = cookieNamed(res, 'sid').split(';')[0].split('=')[1];
    const session = await Session.findOne().lean();
    expect(session.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(session.tokenHash).not.toBe(token);
  });

  it('marks cookies Secure in production', async () => {
    const prod = createApp({
      env: testEnv({ NODE_ENV: 'production', MONGODB_URI: 'mongodb://unused.invalid/db' }),
    });
    const res = await request(prod).post('/api/v1/auth/register').send(newAccount()).expect(201);
    expect(cookieNamed(res, 'sid')).toMatch(/Secure/);
  });
});

describe('carts and accounts', () => {
  it('moves the guest cart into the account on sign-up', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 2 }).expect(200);
    await agent.post('/api/v1/auth/register').send(newAccount()).expect(201);

    const cart = await agent.get('/api/v1/cart').expect(200);
    expect(cartLines(cart)).toEqual({ [ids.drill]: 2 });
    // The guest cart was emptied, so the items are not counted twice.
    const guestCarts = await Cart.find({ cartId: { $not: /^user:/ } }).lean();
    expect(guestCarts.every((c) => c.items.length === 0)).toBe(true);
  });

  it('merges guest and account carts on sign-in, clamped to stock', async () => {
    const account = newAccount();
    const owner = request.agent(app);
    await owner.post('/api/v1/auth/register').send(account).expect(201);
    await owner.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 1 });
    await owner.post('/api/v1/cart/items').send({ productId: ids.rotaryHammer, quantity: 2 });

    // Later, on another device, as a guest:
    const laptop = request.agent(app);
    await laptop.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 2 });
    await laptop.post('/api/v1/cart/items').send({ productId: ids.rotaryHammer, quantity: 2 });
    await laptop.post('/api/v1/cart/items').send({ productId: ids.gloves, quantity: 4 });
    await laptop
      .post('/api/v1/auth/login')
      .send({ email: account.email, password: account.password })
      .expect(200);

    const merged = cartLines(await laptop.get('/api/v1/cart').expect(200));
    expect(merged).toEqual({
      [ids.drill]: 3, // 1 + 2
      [ids.rotaryHammer]: 3, // 2 + 2, but only 3 in stock
      [ids.gloves]: 4,
    });
    // Same account cart on the first device too.
    expect(cartLines(await owner.get('/api/v1/cart').expect(200))).toEqual(merged);
  });

  it('signing out leaves the account cart behind (shared computers stay private)', async () => {
    const account = newAccount();
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send(account).expect(201);
    await agent.post('/api/v1/cart/items').send({ productId: ids.esp32, quantity: 2 });

    await agent.post('/api/v1/auth/logout').expect(200);
    expect((await agent.get('/api/v1/cart')).body.data.items).toEqual([]);

    await agent
      .post('/api/v1/auth/login')
      .send({ email: account.email, password: account.password })
      .expect(200);
    expect(cartLines(await agent.get('/api/v1/cart'))).toEqual({ [ids.esp32]: 2 });
  });

  it("keeps two customers' carts separate", async () => {
    const a = request.agent(app);
    const b = request.agent(app);
    await a.post('/api/v1/auth/register').send(newAccount()).expect(201);
    await b.post('/api/v1/auth/register').send(newAccount()).expect(201);
    await a.post('/api/v1/cart/items').send({ productId: ids.drill, quantity: 1 });

    expect((await b.get('/api/v1/cart')).body.data.items).toEqual([]);
  });
});
