/**
 * Isolated server for Playwright: fresh in-memory MongoDB replica set, seeded
 * catalogue, and the production React build served by Express (same origin),
 * i.e. exactly how the app runs in production, minus the persistent DB.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database } from '../apps/api/src/config/db.js';
import { loadEnv } from '../apps/api/src/config/env.js';
import { createApp } from '../apps/api/src/app.js';
import { seedProducts } from '../apps/api/src/seed/seed.js';
import { Product } from '../apps/api/src/modules/products/product.model.js';
import { Cart } from '../apps/api/src/modules/cart/cart.model.js';
import { Order } from '../apps/api/src/modules/orders/order.model.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.E2E_PORT ?? 4100);

const database = new Database();
await database.connect({ persistDir: null });
await Promise.all([Product.init(), Cart.init(), Order.init()]);
await seedProducts();

const env = loadEnv({
  NODE_ENV: 'test',
  LOG_LEVEL: 'warn',
  RATE_LIMIT_PER_MIN: '5000',
  ORDER_RATE_LIMIT_PER_MIN: '1000',
  WEB_DIST_DIR: path.join(root, 'apps/web/dist'),
});
const app = createApp({ env });

// Test-only hook so each spec starts from a known catalogue state.
app.post('/__e2e__/reset', async (_req, res) => {
  await seedProducts({ reset: true });
  res.sendStatus(204);
});

const server = app.listen(port, () => console.log(`E2E server ready on http://localhost:${port}`));

const stop = () => server.close(() => database.disconnect().finally(() => process.exit(0)));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
