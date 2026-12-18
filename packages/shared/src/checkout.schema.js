import { z } from 'zod';
import { INDIAN_STATES } from './constants.js';

const NAME_RE = /^[\p{L}][\p{L} .'-]*$/u;

const requiredText = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

/** Person's name, shared by checkout and account sign-up. */
export const fullNameField = requiredText('Full name', 2, 80).regex(
  NAME_RE,
  'Full name can only contain letters, spaces, dots, apostrophes and hyphens',
);

/** Normalised (trimmed, lower-cased) email address. */
export const emailField = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

export const customerSchema = z.strictObject({
  fullName: fullNameField,
  email: emailField,
  phone: z
    .string({ error: 'Mobile number is required' })
    .trim()
    .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')),
});

export const shippingAddressSchema = z.strictObject({
  line1: requiredText('Address line 1', 5, 120),
  line2: z
    .string()
    .trim()
    .max(120, 'Address line 2 must be at most 120 characters')
    .optional()
    .transform((v) => v || undefined),
  city: requiredText('City', 2, 60).regex(NAME_RE, 'Enter a valid city name'),
  state: z.enum(INDIAN_STATES, { error: 'Select a state' }),
  pincode: z
    .string({ error: 'PIN code is required' })
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'),
});

/** Body of POST /api/v1/orders */
export const placeOrderSchema = z.strictObject({
  customer: customerSchema,
  shippingAddress: shippingAddressSchema,
  notes: z
    .string()
    .trim()
    .max(300, 'Order notes must be at most 300 characters')
    .optional()
    .transform((v) => v || undefined),
  /**
   * Grand total (paise) the customer saw when confirming. If prices changed in
   * the meantime the API rejects the order instead of silently charging more.
   */
  expectedGrandTotalPaise: z.number().int().nonnegative().optional(),
});
