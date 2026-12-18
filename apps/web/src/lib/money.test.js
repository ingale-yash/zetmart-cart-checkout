import { describe, expect, it } from 'vitest';
import { formatINR } from './money.js';
import { applyCartChange, emptyCart } from './cartMath.js';

// Normalise the narrow no-break spaces some ICU versions emit.
const norm = (s) => s.replace(/\s/g, ' ');

describe('formatINR', () => {
  it('formats paise as rupees with Indian digit grouping', () => {
    expect(norm(formatINR(123_456_78))).toBe('₹1,23,456.78');
    expect(norm(formatINR(349_900))).toBe('₹3,499.00');
  });

  it('drops decimals for whole amounts in compact mode only', () => {
    expect(norm(formatINR(349_900, { compact: true }))).toBe('₹3,499');
    expect(norm(formatINR(349_950, { compact: true }))).toBe('₹3,499.50');
  });

  it('treats invalid input as zero', () => {
    expect(norm(formatINR(Number.NaN))).toBe('₹0.00');
  });
});

describe('applyCartChange (optimistic totals)', () => {
  const cart = {
    items: [
      { productId: 'a', unitPricePaise: 100_000, quantity: 1, lineTotalPaise: 100_000 },
      { productId: 'b', unitPricePaise: 50_000, quantity: 2, lineTotalPaise: 100_000 },
    ],
    totals: {},
    notices: [{ type: 'REMOVED' }],
  };

  it('recomputes line totals and cart totals with the shared calculator', () => {
    const next = applyCartChange(cart, (items) =>
      items.map((i) => (i.productId === 'a' ? { ...i, quantity: 3 } : i)),
    );
    expect(next.items[0].lineTotalPaise).toBe(300_000);
    expect(next.totals).toMatchObject({
      subtotal: 400_000,
      tax: 72_000,
      shipping: 14_900,
      grandTotal: 486_900,
    });
    expect(next.notices).toEqual([]);
  });

  it('switches to free shipping when the threshold is crossed', () => {
    const next = applyCartChange(cart, (items) => items.map((i) => ({ ...i, quantity: 4 })));
    expect(next.totals.subtotal).toBe(600_000);
    expect(next.totals.shipping).toBe(0);
  });

  it('handles removal down to an empty cart', () => {
    const next = applyCartChange(cart, () => []);
    expect(next.totals).toEqual(emptyCart().totals);
  });
});
