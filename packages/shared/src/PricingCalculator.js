import { PRICING } from './constants.js';

/**
 * Pure pricing engine, shared by the API (authoritative totals) and the web app
 * (instant optimistic totals), so both always compute identical numbers. All amounts are integers in paise (1 INR = 100 paise)
 * so totals never suffer floating-point drift.
 *
 * Rules (configurable through the constructor):
 *  - GST is charged on the subtotal (default 18%).
 *  - Shipping is free at or above a threshold (default ₹5,000), otherwise a flat fee (default ₹149).
 *  - Rounding is half-up to the nearest paisa.
 */
export class PricingCalculator {
  #taxRate;
  #freeShippingThresholdPaise;
  #flatShippingPaise;

  /**
   * @param {{ taxRate?: number, freeShippingThresholdPaise?: number, flatShippingPaise?: number }} [config]
   */
  constructor({
    taxRate = PRICING.taxRate,
    freeShippingThresholdPaise = PRICING.freeShippingThresholdPaise,
    flatShippingPaise = PRICING.flatShippingPaise,
  } = {}) {
    if (taxRate < 0 || taxRate > 1) throw new RangeError('taxRate must be between 0 and 1');
    this.#taxRate = taxRate;
    this.#freeShippingThresholdPaise = freeShippingThresholdPaise;
    this.#flatShippingPaise = flatShippingPaise;
  }

  get config() {
    return {
      taxRate: this.#taxRate,
      freeShippingThresholdPaise: this.#freeShippingThresholdPaise,
      flatShippingPaise: this.#flatShippingPaise,
    };
  }

  /**
   * @param {number} unitPricePaise
   * @param {number} quantity
   */
  lineTotal(unitPricePaise, quantity) {
    PricingCalculator.#assertNonNegativeInt(unitPricePaise, 'unitPricePaise');
    PricingCalculator.#assertNonNegativeInt(quantity, 'quantity');
    return unitPricePaise * quantity;
  }

  /**
   * @param {Array<{ unitPricePaise: number, quantity: number }>} lines
   * @returns {{ itemCount: number, subtotal: number, tax: number, shipping: number, grandTotal: number,
   *   freeShippingThreshold: number, amountToFreeShipping: number }}
   */
  calculate(lines) {
    const subtotal = lines.reduce(
      (sum, l) => sum + this.lineTotal(l.unitPricePaise, l.quantity),
      0,
    );
    const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);
    const tax = PricingCalculator.roundHalfUp(subtotal * this.#taxRate);
    const shipping = this.shippingFor(subtotal);
    return {
      itemCount,
      subtotal,
      tax,
      shipping,
      grandTotal: subtotal + tax + shipping,
      freeShippingThreshold: this.#freeShippingThresholdPaise,
      amountToFreeShipping:
        subtotal === 0
          ? this.#freeShippingThresholdPaise
          : Math.max(0, this.#freeShippingThresholdPaise - subtotal),
    };
  }

  /** @param {number} subtotalPaise */
  shippingFor(subtotalPaise) {
    if (subtotalPaise === 0) return 0;
    return subtotalPaise >= this.#freeShippingThresholdPaise ? 0 : this.#flatShippingPaise;
  }

  /**
   * Half-up rounding that is robust to binary float artefacts (e.g. 1.005).
   * @param {number} value
   */
  static roundHalfUp(value) {
    return Math.sign(value) * Math.round(Math.abs(value) + Number.EPSILON * Math.abs(value));
  }

  static #assertNonNegativeInt(value, name) {
    if (!Number.isInteger(value) || value < 0) {
      throw new TypeError(`${name} must be a non-negative integer`);
    }
  }
}
