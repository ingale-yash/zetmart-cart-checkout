import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import mongoose from 'mongoose';
import { logger as defaultLogger } from './config/logger.js';
import { createContainer } from './container.js';
import { cartSession } from './middleware/cartSession.js';
import { authenticate } from './middleware/authenticate.js';
import { PasswordHasher, TEST_SCRYPT } from './modules/auth/PasswordHasher.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { productRoutes } from './modules/products/product.routes.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { orderRoutes } from './modules/orders/order.routes.js';
import { openApiDocument } from './docs/openapi.js';

const REQUEST_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Express application factory. Pure (no listening, no DB connect) so it can be
 * reused by the server, integration tests and Playwright alike.
 *
 * @param {{ env: ReturnType<typeof import('./config/env.js').loadEnv>,
 *   container?: ReturnType<typeof createContainer>,
 *   logger?: import('pino').Logger }} options
 */
export function createApp({ env, container = defaultContainer(env), logger = defaultLogger }) {
  const app = express();
  const { productController, cartController, orderController, authController } =
    container.controllers;
  const secure = env.isProduction;

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY); // real client IPs behind proxies (rate limiting)
  app.set('query parser', 'simple');

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && REQUEST_ID_RE.test(incoming) ? incoming : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/api/v1/health' },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    }),
  );
  app.use(helmet());
  if (env.CORS_ORIGIN.length) {
    app.use('/api', cors({ origin: env.CORS_ORIGIN, credentials: true }));
  }
  app.use(compression());
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  // ---- API ----
  const api = express.Router();
  api.use(createRateLimiter({ perMinute: env.RATE_LIMIT_PER_MIN, name: 'API' }));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', (req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({
      data: {
        status: dbUp ? 'ok' : 'degraded',
        db: dbUp ? 'up' : 'down',
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  });

  api.use(authenticate(container.services.authService, { secure }));

  api.use(
    '/auth',
    authRoutes(authController, {
      credentialsLimiter: createRateLimiter({
        perMinute: env.AUTH_RATE_LIMIT_PER_MIN,
        name: 'sign-in',
      }),
    }),
  );
  api.use('/products', productRoutes(productController));
  api.use('/cart', cartSession({ secure }), cartRoutes(cartController));
  api.use(
    '/orders',
    cartSession({ secure }),
    orderRoutes(orderController, {
      placeOrderLimiter: createRateLimiter({
        perMinute: env.ORDER_RATE_LIMIT_PER_MIN,
        name: 'order',
      }),
    }),
  );
  api.use(notFoundHandler);

  app.use('/api/v1', api);
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, { customSiteTitle: 'ZetMart API Docs' }),
  );
  app.get('/api/openapi.json', (_req, res) => res.json(openApiDocument));
  app.use('/api', notFoundHandler);

  // ---- Web app (production: single origin, so cookies stay first-party) ----
  if (env.WEB_DIST_DIR && fs.existsSync(path.join(env.WEB_DIST_DIR, 'index.html'))) {
    const dist = path.resolve(env.WEB_DIST_DIR);
    app.use(
      express.static(dist, {
        index: false,
        setHeaders: (res, filePath) => {
          // Vite emits content-hashed assets: cache them forever; never cache HTML.
          res.setHeader(
            'Cache-Control',
            filePath.includes(`${path.sep}assets${path.sep}`)
              ? 'public, max-age=31536000, immutable'
              : 'no-cache',
          );
        },
      }),
    );
    // SPA fallback for client-side routes.
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

/**
 * Production wiring: strong password hashing and Secure cookies. Only the test
 * environment gets cheap hashing so the suite stays fast.
 * @param {ReturnType<typeof import('./config/env.js').loadEnv>} env
 */
function defaultContainer(env) {
  return createContainer({
    secureCookies: env.isProduction,
    ...(env.isTest ? { passwordHasher: new PasswordHasher(TEST_SCRYPT) } : {}),
  });
}
