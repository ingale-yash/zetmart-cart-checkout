/**
 * OpenAPI 3.1 description of the public API (served at /api/docs).
 */
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const dataOf = (schema) => ({
  type: 'object',
  properties: { data: schema },
  required: ['data'],
});
const json = (schema, description = 'OK') => ({
  description,
  content: { 'application/json': { schema } },
});
const errorResponse = (description) => json(ref('Error'), description);

const productIdParam = {
  name: 'productId',
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[a-f0-9]{24}$' },
};

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'ZetMart Industrial Supply API',
    version: '1.0.0',
    description:
      'Catalogue, cart, accounts and checkout API. Amounts are integers in **paise** (₹1 = 100 paise).\n\n' +
      '**Sessions:** guests get an anonymous httpOnly `cartId` cookie automatically. ' +
      '`POST /auth/register` or `/auth/login` sets an httpOnly `sid` session cookie and moves the ' +
      'guest cart into the account. Orders require a signed-in account.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Products' },
    { name: 'Cart' },
    { name: 'Orders' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness and database status',
        responses: {
          200: json(dataOf({ type: 'object' })),
          503: errorResponse('Database unavailable'),
        },
      },
    },
    '/products': {
      get: {
        tags: ['Products'],
        summary: 'List products (search, filter, sort, paginate)',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 80 } },
          { name: 'category', in: 'query', schema: ref('Category') },
          {
            name: 'sort',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['relevance', 'price_asc', 'price_desc', 'newest', 'rating'],
              default: 'relevance',
            },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 48, default: 12 },
          },
        ],
        responses: {
          200: json(
            dataOf({
              type: 'object',
              properties: {
                items: { type: 'array', items: ref('Product') },
                pagination: ref('Pagination'),
              },
            }),
          ),
          400: errorResponse('Invalid query'),
        },
      },
    },
    '/products/categories': {
      get: {
        tags: ['Products'],
        summary: 'Categories with product counts',
        responses: {
          200: json(
            dataOf({
              type: 'array',
              items: {
                type: 'object',
                properties: { name: ref('Category'), count: { type: 'integer' } },
              },
            }),
          ),
        },
      },
    },
    '/products/{slug}': {
      get: {
        tags: ['Products'],
        summary: 'Product details',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: json(dataOf(ref('Product'))), 404: errorResponse('Not found') },
      },
    },
    '/cart': {
      get: {
        tags: ['Cart'],
        summary: 'Current cart with live prices and totals',
        responses: { 200: json(dataOf(ref('Cart'))) },
      },
      delete: {
        tags: ['Cart'],
        summary: 'Empty the cart',
        responses: { 200: json(dataOf(ref('Cart'))) },
      },
    },
    '/cart/items': {
      post: {
        tags: ['Cart'],
        summary: 'Add a product (merges with an existing line)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['productId'],
                additionalProperties: false,
                properties: {
                  productId: { type: 'string' },
                  quantity: { type: 'integer', minimum: 1, maximum: 20, default: 1 },
                },
              },
            },
          },
        },
        responses: {
          200: json(dataOf(ref('Cart'))),
          400: errorResponse('Invalid input'),
          404: errorResponse('Product not found'),
          409: errorResponse('Out of stock / quantity unavailable'),
        },
      },
    },
    '/cart/items/{productId}': {
      patch: {
        tags: ['Cart'],
        summary: 'Set the quantity of a cart line',
        parameters: [productIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['quantity'],
                additionalProperties: false,
                properties: { quantity: { type: 'integer', minimum: 1, maximum: 20 } },
              },
            },
          },
        },
        responses: {
          200: json(dataOf(ref('Cart'))),
          400: errorResponse('Invalid input'),
          404: errorResponse('Item not in cart'),
          409: errorResponse('Quantity unavailable'),
        },
      },
      delete: {
        tags: ['Cart'],
        summary: 'Remove a cart line (idempotent)',
        parameters: [productIdParam],
        responses: { 200: json(dataOf(ref('Cart'))) },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create an account and sign in (sets the `sid` cookie; merges the guest cart)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: ref('RegisterRequest') } },
        },
        responses: {
          201: json(dataOf(ref('AuthResult')), 'Account created and signed in'),
          400: errorResponse('Validation failed (e.g. weak password)'),
          409: errorResponse('EMAIL_TAKEN'),
          429: errorResponse('Rate limited'),
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in (sets the `sid` cookie; merges the guest cart into the account)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: ref('LoginRequest') } },
        },
        responses: {
          200: json(dataOf(ref('AuthResult')), 'Signed in'),
          401: errorResponse('INVALID_CREDENTIALS (same response for unknown email)'),
          429: errorResponse('Rate limited (brute-force protection)'),
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Sign out (revokes the session server-side and clears the cookie)',
        responses: { 200: json(dataOf(ref('AuthResult')), '`{ user: null }`') },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Current user, or `{ user: null }` for guests',
        responses: { 200: json(dataOf(ref('AuthResult'))) },
      },
    },
    '/orders': {
      get: {
        tags: ['Orders'],
        summary: "The signed-in user's orders, newest first",
        security: [{ sessionCookie: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
          },
        ],
        responses: {
          200: json(
            dataOf({
              type: 'object',
              properties: {
                items: { type: 'array', items: ref('Order') },
                pagination: ref('Pagination'),
              },
            }),
          ),
          401: errorResponse('Not signed in'),
        },
      },
      post: {
        security: [{ sessionCookie: [] }],
        tags: ['Orders'],
        summary: 'Place an order from the current cart (no payment: pay on delivery)',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: true,
            description:
              'Unique per checkout attempt (e.g. a UUID). Retrying with the same key returns the same order.',
            schema: { type: 'string', minLength: 8, maxLength: 100 },
          },
        ],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: ref('PlaceOrderRequest') } },
        },
        responses: {
          201: json(dataOf(ref('Order')), 'Order created'),
          200: json(
            dataOf(ref('Order')),
            'Replay of an already placed order (same Idempotency-Key)',
          ),
          400: errorResponse('Validation failed / empty cart'),
          401: errorResponse('Not signed in'),
          409: errorResponse('Insufficient stock / price changed / key reused'),
          429: errorResponse('Rate limited'),
        },
      },
    },
    '/orders/{orderNumber}': {
      get: {
        tags: ['Orders'],
        summary: 'Order summary (only visible to the account that placed it)',
        security: [{ sessionCookie: [] }],
        parameters: [
          {
            name: 'orderNumber',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'ZW-20261218-7KQ2MX' },
          },
        ],
        responses: {
          200: json(dataOf(ref('Order'))),
          401: errorResponse('Not signed in'),
          404: errorResponse("Not found (also for other accounts' orders)"),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      sessionCookie: { type: 'apiKey', in: 'cookie', name: 'sid' },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'Asha Rao' },
          email: { type: 'string', format: 'email' },
        },
      },
      AuthResult: {
        type: 'object',
        properties: { user: { oneOf: [ref('User'), { type: 'null' }] } },
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        additionalProperties: false,
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 80, example: 'Asha Rao' },
          email: { type: 'string', format: 'email', example: 'asha.rao@example.com' },
          password: {
            type: 'string',
            minLength: 8,
            maxLength: 72,
            description: 'At least one letter and one digit',
            example: 'Workshop42',
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', format: 'email', example: 'asha.rao@example.com' },
          password: { type: 'string', example: 'Workshop42' },
        },
      },
      Category: {
        type: 'string',
        enum: ['Power Tools', 'Hand Tools', 'Fasteners', 'Electronics & Components', 'Safety Gear'],
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
      Product: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sku: { type: 'string' },
          slug: { type: 'string' },
          name: { type: 'string' },
          brand: { type: 'string' },
          category: ref('Category'),
          description: { type: 'string' },
          highlights: { type: 'array', items: { type: 'string' } },
          pricePaise: { type: 'integer' },
          mrpPaise: { type: 'integer' },
          discountPercent: { type: 'integer' },
          stock: { type: 'integer' },
          inStock: { type: 'boolean' },
          unit: { type: 'string' },
          specs: {
            type: 'array',
            items: {
              type: 'object',
              properties: { label: { type: 'string' }, value: { type: 'string' } },
            },
          },
          images: { type: 'array', items: { type: 'string' } },
          rating: { type: 'number' },
          reviewCount: { type: 'integer' },
        },
      },
      Totals: {
        type: 'object',
        properties: {
          itemCount: { type: 'integer' },
          subtotal: { type: 'integer' },
          tax: { type: 'integer' },
          shipping: { type: 'integer' },
          grandTotal: { type: 'integer' },
          freeShippingThreshold: { type: 'integer' },
          amountToFreeShipping: { type: 'integer' },
        },
      },
      CartItem: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          slug: { type: 'string' },
          sku: { type: 'string' },
          name: { type: 'string' },
          brand: { type: 'string' },
          image: { type: ['string', 'null'] },
          unit: { type: 'string' },
          unitPricePaise: { type: 'integer' },
          mrpPaise: { type: 'integer' },
          quantity: { type: 'integer' },
          maxQuantity: { type: 'integer' },
          lineTotalPaise: { type: 'integer' },
        },
      },
      Cart: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('CartItem') },
          totals: ref('Totals'),
          notices: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string', enum: ['REMOVED', 'OUT_OF_STOCK', 'QUANTITY_ADJUSTED'] },
                productId: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
      PlaceOrderRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['customer', 'shippingAddress'],
        properties: {
          customer: {
            type: 'object',
            required: ['fullName', 'email', 'phone'],
            properties: {
              fullName: { type: 'string', example: 'Asha Rao' },
              email: { type: 'string', format: 'email', example: 'asha@example.com' },
              phone: { type: 'string', example: '9876543210' },
            },
          },
          shippingAddress: {
            type: 'object',
            required: ['line1', 'city', 'state', 'pincode'],
            properties: {
              line1: { type: 'string', example: '42, 2nd Cross, Peenya Industrial Area' },
              line2: { type: 'string', example: 'Phase 2' },
              city: { type: 'string', example: 'Bengaluru' },
              state: { type: 'string', example: 'Karnataka' },
              pincode: { type: 'string', example: '560058' },
            },
          },
          notes: { type: 'string', maxLength: 300 },
          expectedGrandTotalPaise: {
            type: 'integer',
            description: 'Optional guard: reject with 409 PRICE_CHANGED if the total changed.',
          },
        },
      },
      Order: {
        type: 'object',
        properties: {
          orderNumber: { type: 'string' },
          status: { type: 'string' },
          placedAt: { type: 'string', format: 'date-time' },
          paymentMethod: { type: 'string', enum: ['PAY_ON_DELIVERY'] },
          currency: { type: 'string' },
          taxRate: { type: 'number' },
          customer: { type: 'object' },
          shippingAddress: { type: 'object' },
          notes: { type: ['string', 'null'] },
          items: { type: 'array', items: { type: 'object' } },
          totals: ref('Totals'),
        },
      },
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
              details: {},
              requestId: { type: 'string' },
            },
          },
        },
      },
    },
  },
};
