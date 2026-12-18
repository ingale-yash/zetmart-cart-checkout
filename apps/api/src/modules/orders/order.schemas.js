import { z } from 'zod';

export { placeOrderSchema as placeOrderBody } from '@zetmart/shared';

export const orderNumberParams = z.strictObject({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^ZW-\d{8}-[A-Z0-9]{6}$/, 'Invalid order number'),
});

/** Client-generated key (UUID recommended) that makes order placement safe to retry. */
export const idempotencyKeyHeader = z
  .string({ error: 'Idempotency-Key header is required' })
  .trim()
  .min(8, 'Idempotency-Key must be 8-100 characters')
  .max(100, 'Idempotency-Key must be 8-100 characters')
  .regex(/^[A-Za-z0-9_-]+$/, 'Idempotency-Key may contain only letters, digits, "-" and "_"');

export const listOrdersQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
