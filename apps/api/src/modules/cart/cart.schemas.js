import { z } from 'zod';
import { MAX_QTY_PER_LINE } from '@zetmart/shared';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid product id');

const quantity = z
  .number({ error: 'Quantity must be a number' })
  .int('Quantity must be a whole number')
  .min(1, 'Quantity must be at least 1')
  .max(MAX_QTY_PER_LINE, `You can order at most ${MAX_QTY_PER_LINE} units of an item`);

export const addItemBody = z.strictObject({
  productId: objectId,
  quantity: quantity.default(1),
});

export const updateItemBody = z.strictObject({ quantity });

export const productIdParams = z.strictObject({ productId: objectId });
