import { describe, expect, it } from 'vitest';
import { PricingCalculator } from '@zetmart/shared';

describe('PricingCalculator', () => {
  const calc = new PricingCalculator(); // 18% GST, free shipping ≥ ₹5,000, else ₹149

  it('returns zero totals and no shipping for an empty cart', () => {
    expect(calc.calculate([])).toEqual({
      itemCount: 0,
      subtotal: 0,
      tax: 0,
      shipping: 0,
      grandTotal: 0,
      freeShippingThreshold: 500_000,
      amountToFreeShipping: 500_000,
    });
  });

  it('computes subtotal, GST, flat shipping and grand total below the threshold', () => {
    const totals = calc.calculate([
      { unitPricePaise: 34_900, quantity: 2 }, // ₹698
      { unitPricePaise: 54_900, quantity: 1 }, // ₹549
    ]);
    expect(totals.itemCount).toBe(3);
    expect(totals.subtotal).toBe(124_700);
    expect(totals.tax).toBe(22_446); // 18% of 124,700
    expect(totals.shipping).toBe(14_900);
    expect(totals.grandTotal).toBe(124_700 + 22_446 + 14_900);
    expect(totals.amountToFreeShipping).toBe(500_000 - 124_700);
  });

  it('gives free shipping exactly at the threshold', () => {
    const totals = calc.calculate([{ unitPricePaise: 250_000, quantity: 2 }]);
    expect(totals.subtotal).toBe(500_000);
    expect(totals.shipping).toBe(0);
    expect(totals.amountToFreeShipping).toBe(0);
  });

  it('charges shipping one paisa below the threshold', () => {
    expect(calc.calculate([{ unitPricePaise: 499_999, quantity: 1 }]).shipping).toBe(14_900);
  });

  it('rounds GST half-up to the nearest paisa', () => {
    // 18% of 25 paise = 4.5 → 5 ; 18% of 3 = 0.54 → 1 ; 18% of 2 = 0.36 → 0
    expect(calc.calculate([{ unitPricePaise: 25, quantity: 1 }]).tax).toBe(5);
    expect(calc.calculate([{ unitPricePaise: 3, quantity: 1 }]).tax).toBe(1);
    expect(calc.calculate([{ unitPricePaise: 2, quantity: 1 }]).tax).toBe(0);
  });

  it('roundHalfUp is robust to binary floating point artefacts', () => {
    expect(PricingCalculator.roundHalfUp(1.005 * 100)).toBe(101);
    expect(PricingCalculator.roundHalfUp(2.5)).toBe(3);
    expect(PricingCalculator.roundHalfUp(2.4999)).toBe(2);
  });

  it('rejects non-integer or negative amounts', () => {
    expect(() => calc.lineTotal(10.5, 1)).toThrow(TypeError);
    expect(() => calc.lineTotal(100, -1)).toThrow(TypeError);
  });

  it('supports custom configuration', () => {
    const custom = new PricingCalculator({
      taxRate: 0.05,
      freeShippingThresholdPaise: 1000,
      flatShippingPaise: 50,
    });
    const totals = custom.calculate([{ unitPricePaise: 400, quantity: 2 }]);
    expect(totals).toMatchObject({ subtotal: 800, tax: 40, shipping: 50, grandTotal: 890 });
    expect(() => new PricingCalculator({ taxRate: 2 })).toThrow(RangeError);
  });
});
