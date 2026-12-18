/**
 * CLI: `npm run seed` (upsert catalogue) or `npm run seed -- --reset`
 * (also wipe carts and orders). Uses MONGODB_URI, or the embedded dev database.
 */
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Database } from '../config/db.js';
import { seedProducts } from './seed.js';
import { Product } from '../modules/products/product.model.js';

const database = new Database();
try {
  await database.connect({ uri: env.MONGODB_URI });
  await Product.init();
  const result = await seedProducts({ reset: process.argv.includes('--reset') });
  logger.info(result, 'Seed complete');
} catch (err) {
  logger.error({ err }, 'Seed failed');
  process.exitCode = 1;
} finally {
  await database.disconnect();
}
