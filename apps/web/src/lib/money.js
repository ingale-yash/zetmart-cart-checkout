const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/**
 * Format an integer amount of paise as Indian Rupees, e.g. 123456 → "₹1,234.56".
 * Whole-rupee amounts drop the decimals when `compact` is set ("₹1,234").
 * @param {number} paise
 * @param {{ compact?: boolean }} [options]
 */
export function formatINR(paise, { compact = false } = {}) {
  const rupees = (Number.isFinite(paise) ? paise : 0) / 100;
  if (compact && Number.isInteger(rupees)) return inrWhole.format(rupees);
  return inr.format(rupees);
}
