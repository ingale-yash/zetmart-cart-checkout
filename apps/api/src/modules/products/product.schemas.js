import { z } from 'zod';
import { PRODUCT_CATEGORIES } from './product.model.js';
import { PRODUCT_SORTS } from './product.repository.js';

export const listProductsQuery = z.object({
  search: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => v || undefined),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  sort: z.enum(PRODUCT_SORTS).default('relevance'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export const productSlugParams = z.strictObject({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid product slug')
    .max(160),
});
