import { PricingCalculator } from '@zetmart/shared/pricing';

const calculator = new PricingCalculator();

/**
 * Optimistically apply a change to a cached cart and recompute its totals with
 * the same PricingCalculator the server uses, so the UI updates instantly and
 * matches the server response exactly.
 *
 * @param {any} cart cached cart DTO
 * @param {(items: any[]) => any[]} changeItems
 */
export function applyCartChange(cart, changeItems) {
  if (!cart) return cart;
  const items = changeItems(cart.items).map((i) => ({
    ...i,
    lineTotalPaise: calculator.lineTotal(i.unitPricePaise, i.quantity),
  }));
  const totals = calculator.calculate(
    items.map((i) => ({ unitPricePaise: i.unitPricePaise, quantity: i.quantity })),
  );
  return { ...cart, items, totals, notices: [] };
}

export const emptyCart = () => ({
  items: [],
  totals: calculator.calculate([]),
  notices: [],
});
