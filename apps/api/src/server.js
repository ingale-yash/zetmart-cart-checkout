import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { Database } from './config/db.js';
import { createApp } from './app.js';
import { seedProducts } from './seed/seed.js';
import { Product } from './modules/products/product.model.js';
import { Cart } from './modules/cart/cart.model.js';
import { Order } from './modules/orders/order.model.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultWebDist = path.resolve(here, '../../web/dist');

async function main() {
  const database = new Database();
  const { embedded } = await database.connect({ uri: env.MONGODB_URI });

  // Make sure indexes exist before taking traffic (unique keys back idempotency).
  await Promise.all([Product.init(), Cart.init(), Order.init()]);

  if (embedded && (await Product.estimatedDocumentCount()) === 0) {
    const result = await seedProducts();
    logger.info(result, 'Seeded embedded database with the product catalogue');
  }

  const app = createApp({ env: { ...env, WEB_DIST_DIR: env.WEB_DIST_DIR ?? defaultWebDist } });
  const server = app.listen(env.PORT, () => {
    logger.info(`ZetMart API listening on http://localhost:${env.PORT} (docs: /api/docs)`);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down gracefully');
    const force = setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await database.disconnect().catch((err) => logger.error({ err }, 'Error closing database'));
      clearTimeout(force);
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

process.on('unhandledRejection', (err) => {
  logger.fatal({ err }, 'Unhandled promise rejection');
  process.exit(1);
});

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
