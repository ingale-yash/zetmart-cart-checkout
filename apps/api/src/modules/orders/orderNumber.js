import { randomInt } from 'node:crypto';

// Unambiguous characters (no 0/O, 1/I/L) so numbers are easy to read out on a call.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/**
 * Human-friendly, non-sequential order number, e.g. `ZW-20261218-7KQ2MX`.
 * Non-sequential so order volume and other customers' orders cannot be guessed.
 * @param {Date} [date]
 */
export function generateOrderNumber(date = new Date()) {
  const ymd = date.toISOString().slice(0, 10).replaceAll('-', '');
  let suffix = '';
  for (let i = 0; i < 6; i += 1) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `ZW-${ymd}-${suffix}`;
}
