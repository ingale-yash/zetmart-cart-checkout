import { describe, expect, it } from 'vitest';
import { placeOrderSchema } from '@zetmart/shared';
import { validCheckout } from '../helpers/testDb.js';

describe('placeOrderSchema (shared by API and web)', () => {
  it('accepts a valid checkout and normalises the input', () => {
    const input = validCheckout();
    input.customer.email = '  Asha.Rao@Example.com ';
    input.customer.phone = '+91 98765-43210';
    const result = placeOrderSchema.parse(input);
    expect(result.customer.email).toBe('asha.rao@example.com');
    expect(result.customer.phone).toBe('9876543210');
  });

  it.each([
    ['customer.phone', (d) => (d.customer.phone = '12345')],
    ['customer.phone', (d) => (d.customer.phone = '5876543210')], // must start 6-9
    ['customer.email', (d) => (d.customer.email = 'not-an-email')],
    ['customer.fullName', (d) => (d.customer.fullName = 'A')],
    ['customer.fullName', (d) => (d.customer.fullName = 'Robert<script>')],
    ['shippingAddress.pincode', (d) => (d.shippingAddress.pincode = '056005')],
    ['shippingAddress.state', (d) => (d.shippingAddress.state = 'Atlantis')],
    ['shippingAddress.line1', (d) => (d.shippingAddress.line1 = '  ')],
  ])('rejects invalid %s', (path, mutate) => {
    const data = validCheckout();
    mutate(data);
    const result = placeOrderSchema.safeParse(data);
    expect(result.success).toBe(false);
    expect(result.error.issues.map((i) => i.path.join('.'))).toContain(path);
  });

  it('rejects unknown keys (blocks mass-assignment / operator injection)', () => {
    const data = { ...validCheckout(), totals: { grandTotal: 1 } };
    expect(placeOrderSchema.safeParse(data).success).toBe(false);
    const nested = validCheckout();
    nested.customer.$where = 'sleep(1000)';
    expect(placeOrderSchema.safeParse(nested).success).toBe(false);
  });
});
