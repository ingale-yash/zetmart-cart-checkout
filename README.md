# ZetMart Industrial Supply: Cart & Checkout

A full-stack **MERN** web application (MongoDB · Express · React · Node.js, plain
JavaScript) built for the **Zetwerk Software Development Intern assignment B:
E-Commerce Cart & Checkout System**.

ZetMart is a storefront for industrial and maker supplies: power tools, hand tools,
fasteners, electronics and safety gear. Customers browse the catalogue, build a cart
with live stock and price checks, check out with a validated form, and get an order
summary. **Payment is out of scope**, so orders are placed as _Pay on delivery_.

> **Live app:** https://zetmart.vercel.app · **API docs:** https://zetmart-api.onrender.com/api/docs · **Repository:** https://github.com/ingale-yash/zetmart-cart-checkout
>
> The API runs on Render's free tier, which sleeps after 15 minutes idle: if the first load shows no products, wait about a minute and refresh.

| Product listing                                             | Product details                                                     | Cart drawer                                             |
| ----------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| ![Product listing](docs/screenshots/01-product-listing.png) | ![Product details](docs/screenshots/02-product-details.png)         | ![Cart drawer](docs/screenshots/03-cart-drawer.png)     |
| **Cart with live totals**                                   | **Checkout validation**                                             | **Order summary**                                       |
| ![Cart](docs/screenshots/04-cart.png)                       | ![Checkout validation](docs/screenshots/05-checkout-validation.png) | ![Order summary](docs/screenshots/06-order-summary.png) |
| **Sign in at checkout**                                     | **My orders**                                                       |                                                         |
| ![Sign in](docs/screenshots/08-sign-in.png)                 | ![My orders](docs/screenshots/09-my-orders.png)                     |                                                         |

<sub>Regenerate with `BASE_URL=http://localhost:4000 node e2e/capture-screenshots.js` while the app is running.</sub>

---

## Contents

1. [Features vs. requirements](#features-vs-requirements)
2. [Tech stack](#tech-stack-and-why)
3. [Quick start](#quick-start)
4. [Sample usage / test flow](#sample-usage--test-flow)
5. [Running the tests](#running-the-tests)
6. [API reference](#api-reference)
7. [Project structure](#project-structure)
8. [Design decisions](#design-decisions)
9. [Configuration](#configuration)
10. [Deployment](#deployment)
11. [Future improvements](#future-improvements)

---

## Features vs. requirements

| #   | Requirement                                      | Implementation                                                                                                                                                                                                                                                                              |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Product listing & product details page           | `/products`: search, category chips, sort, pagination, skeleton loaders, empty/error states. `/products/:slug`: specs table, price with MRP and discount, stock badge, quantity picker.                                                                                                     |
| 2   | Add items to cart, update quantity, remove items | Add from the grid or details page (a slide-over cart drawer opens). The `/cart` page has quantity steppers bounded by live stock and remove with **Undo**.                                                                                                                                  |
| 3   | Dynamic cart total calculation                   | Subtotal, **18% GST**, shipping (free from ₹5,000, otherwise ₹149) and grand total. They are computed **server-side** from live prices and update **instantly** in the UI, because the client runs the _same_ shared `PricingCalculator`. A progress bar shows the free-shipping threshold. |
| 4   | Checkout form to place the order                 | Contact and address form (10-digit Indian mobile, 6-digit PIN, state list) validated with the same Zod schema on client and server. Placing an order is transactional and idempotent.                                                                                                       |
| 5   | Order summary page                               | `/orders/:orderNumber`: confirmation, order number (copy button), items, totals, address, payment method and print view. It works after a page reload.                                                                                                                                      |
| +   | Customer accounts                                | Sign up, sign in and sign out. Browsing and the cart work for guests; **checkout needs an account**, and the guest cart moves into the account on sign-in. **My orders** shows order history, checkout is prefilled from the account, and each order is visible only to its owner.          |
| –   | Payment out of scope                             | No payment step. Orders are marked `PAY_ON_DELIVERY`.                                                                                                                                                                                                                                       |

**Production-grade extras:**

- **Inventory:** stock is reserved atomically inside a MongoDB transaction, so the store never oversells, even when two customers race for the last unit.
- **Idempotency:** placing an order uses an `Idempotency-Key`, so a double click or a retry can't create a duplicate order.
- **Price-change guard:** if prices change between review and submit, the order is rejected with `409 PRICE_CHANGED`.
- **Cart reconciliation:** items that sold out or were delisted are removed, and quantities above available stock are clamped. Each change is explained to the user.
- **Security:**
  - passwords hashed with **scrypt** (salted, memory-hard; built into Node)
  - server-side sessions in httpOnly, SameSite cookies; sign-out revokes the session in the database, and only a hash of each session token is stored
  - sign-in is rate limited against brute force, and a wrong password and an unknown email get the same answer
  - helmet with CSP, plus general API rate limiting
  - strict input validation that rejects unknown keys, which blocks NoSQL operator injection and mass assignment
  - orders readable only by the account that placed them
- **Observability:** structured pino logs, an `X-Request-Id` on every response, a consistent JSON error envelope and a health endpoint.
- **Accessibility:**
  - semantic HTML, labelled controls, a skip link and visible focus
  - the cart drawer is a modal dialog with a focus trap and closes with Esc
  - `aria-live` announcements for cart totals and toasts
- **Docs:** OpenAPI docs at `/api/docs` and a Postman collection in [`docs/`](docs/postman_collection.json).
- **Tests:** 150 automated tests: API unit and integration tests, React component tests, and Playwright end-to-end runs on desktop and mobile viewports.

---

## Tech stack (and why)

The stack follows the job description: Node.js with Express, MongoDB data
modelling, OOP fundamentals, Git, Postman, and a front-end framework.

| Layer    | Choice                                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Runtime  | Node.js 22 (ES modules)                                                                                                           |
| API      | Express 5, Mongoose 9, Zod 4, helmet, express-rate-limit, pino                                                                    |
| Database | MongoDB (replica set, so transactions work). It auto-starts locally via `mongodb-memory-server`, so you don't need to install it. |
| Frontend | React 19, Vite, React Router, TanStack Query, React Hook Form, CSS Modules                                                        |
| Shared   | `@zetmart/shared` holds the pricing engine, constants and checkout schema, used by both API and UI                                |
| Testing  | Vitest, Supertest, React Testing Library, MSW, Playwright                                                                         |
| Quality  | ESLint, Prettier, JSDoc on public classes and methods                                                                             |

**OOP design:**

- `BaseRepository` is an abstract generic data-access class. `ProductRepository`, `CartRepository` and `OrderRepository` extend it.
- Services (`ProductService`, `CartService`, `OrderService`) hold the business rules. Their dependencies come in through the constructor, and `container.js` wires them together.
- `BaseController` handles async errors and builds responses.
- `PricingCalculator` is a pure class with private `#fields`.
- `AppError` has subclasses such as `NotFoundError` and `InsufficientStockError`.

See [docs/architecture.md](docs/architecture.md) for diagrams.

---

## Quick start

**Prerequisites:** Node.js **22.9+** and npm 10+. That's all. MongoDB is optional, because a local
replica set starts automatically.

```bash
git clone <repo-url> zetmart && cd zetmart
npm install            # installs all workspaces (first run also downloads a MongoDB binary)
npm run dev            # API on :4000 + web app on :5173
```

Open **http://localhost:5173**.

On first start the API boots an embedded MongoDB replica set on port `27117` and stores
its data in `./.data/mongo`, so it survives restarts. It also seeds 18 demo products
automatically. Delete `.data/` to start over.

| URL                                 | What                                                |
| ----------------------------------- | --------------------------------------------------- |
| http://localhost:5173               | Web app (Vite dev server, proxies `/api` → `:4000`) |
| http://localhost:4000/api/docs      | Swagger UI (interactive API docs)                   |
| http://localhost:4000/api/v1/health | Health check                                        |

### Using your own MongoDB (optional)

Copy `.env.example` to `.env` and set `MONGODB_URI`. It must point to a replica set,
because transactions need one. A MongoDB Atlas cluster works as-is.

```bash
cp .env.example .env
# MONGODB_URI=mongodb://127.0.0.1:27017/zetmart?replicaSet=rs0
npm run seed           # upsert the demo catalogue
npm run seed -- --reset  # also wipe carts and orders
```

### Production build (single origin)

```bash
npm run build          # builds the React app into apps/web/dist
NODE_ENV=production npm start   # Express serves the API and the built app on :4000
```

---

## Sample usage / test flow

Follow these steps after `npm run dev`. The Playwright spec `e2e/checkout-flow.spec.js`
automates exactly this flow.

1. **Browse.** Open http://localhost:5173. You're redirected to `/products`, which shows 12 of 18 products with prices, discounts and stock badges.
2. **Filter and search.** Click the **Power Tools** chip (4 products), sort by _Price: low to high_, or search for `gloves` in the header.
3. **Product details.** Open **Voltforge 650W Impact Drill** to see the price (₹3,499, MRP ₹4,499, 22% off), stock and the specs table.
4. **Add to cart.** Set the quantity to **2** and click **Add to cart**. The cart drawer opens and the header badge shows **2**.
5. **Add another product.** Search `gloves` and click **Add to cart** on _Kavach Cut-Resistant Gloves_ (₹349). The badge shows **3**.
6. **Watch the totals update.** Open **View cart**:
   - The subtotal is **₹7,347.00** and shipping is **FREE**, because the subtotal is ₹5,000 or more.
   - Click **+** on the gloves. The subtotal becomes **₹7,696.00** immediately.
7. **Remove an item.** Click **Remove** on the drill (an **Undo** toast appears). The subtotal is now **₹698.00**, so shipping becomes **₹149** and the free-shipping bar shows how much more you need. The total is **₹972.64**: 698 + 125.64 GST + 149.
8. **Sign up to check out.** Click **Proceed to checkout**. As a guest you're taken to **Sign in**, with a note that your cart is saved. Click **Create an account** and enter:
   - Asha Rao · `asha.rao@example.com` · password `Workshop42` (8+ characters with a letter and a number)

   You land straight back on checkout. The header says **Hi, Asha**, your cart is unchanged, and your name and email are already filled in.

9. **Check validation.** Clear the name and click **Place order**. You'll see inline errors. Try mobile `12345` to see the mobile-number error, or PIN `000000` to see the PIN error.
10. **Place the order.** Fill in valid details, for example:
    - Asha Rao · `9876543210`
    - 42, 2nd Cross, Peenya Industrial Area · Bengaluru · Karnataka · `560058`

    Then click **Place order**.

11. **Order summary.** You land on `/orders/ZW-YYYYMMDD-XXXXXX`, which shows the confirmation, items, totals, address and _Pay on delivery_. Reloading still shows the order. The cart is now empty.
12. **My orders.** Open the **Hi, Asha** menu and choose **My orders**: the order is listed with its total.
13. **Accounts and privacy:**
    - Choose **Sign out**: the cart badge clears, so the next person on this computer sees nothing of yours.
    - Add something as a guest, then **Sign in** again: the guest item is merged into your saved cart.
    - Open your order link in a private window: you're asked to sign in, and a different account gets _Order not found_.
14. **Edge cases worth trying:**
    - _Shakti 32-in-1 Screwdriver Set_ is out of stock, so it can't be added.
    - _Torqon Rotary Hammer_ has only 3 in stock. The **+** button stops at 3, and the API rejects more with `409`.
    - `/checkout` with an empty cart redirects to `/cart`.
    - Unknown products and routes show friendly not-found pages; account pages send guests to sign in.

**Postman:** import `docs/postman_collection.json` and run the folders top to bottom:
Products → Cart → Auth → Orders. Postman keeps the cart and session cookies automatically,
and the Auth folder registers a fresh account on every run.

---

## Running the tests

```bash
npm run lint           # ESLint (zero warnings allowed)
npm test               # API (Vitest + Supertest + in-memory MongoDB) and web (Vitest + RTL + MSW)
npm run e2e            # Playwright: builds the app, starts an isolated server + DB, runs specs
npm run verify         # everything above + production build
```

| Suite           | Count                 | What it covers                                                                                                                                                                                                                                                                                                                                      |
| --------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API unit        | 28                    | `PricingCalculator` (GST rounding, free-shipping boundary), `CartService` with in-memory fakes, the shared checkout schema                                                                                                                                                                                                                          |
| API integration | 72                    | Every endpoint against a real MongoDB replica set: sign-up/sign-in/sign-out, password hashing, session revocation and expiry, brute-force limiting, guest-cart merge, validation, cart isolation, stock caps, transactional orders, idempotency (sequential and concurrent), overselling races, price-change guard, rate limiting, security headers |
| Web             | 42                    | Sign-in redirect and return to checkout, sign-up validation, account menu, My orders, product art is valid SVG, money formatting, optimistic totals, stepper, listing and filters, add to cart with the drawer, quantity and remove with undo, checkout validation and the full order flow, using the real hooks and router against an MSW fake API |
| E2E             | 4 specs × 2 viewports | Full purchase journey with sign-up on desktop and mobile Chrome, accounts (cart merge, sign-out, private orders), stock limits, not-found states                                                                                                                                                                                                    |

> E2E uses your installed Google Chrome. To use Playwright's bundled Chromium instead, run
> `npm run e2e:install` and set `PW_CHANNEL=chromium`. To run the specs against a deployed
> environment, set `BASE_URL=https://… npm run e2e`.

---

## API reference

Base path: `/api/v1`. Every response is `{ "data": … }`, and every error is
`{ "error": { code, message, details?, requestId } }`. Amounts are **integers in paise**.

| Method | Path                                             | Description                                                                                  |
| ------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| GET    | `/health`                                        | Liveness + DB status                                                                         |
| GET    | `/products?search=&category=&sort=&page=&limit=` | Paginated catalogue (`sort`: `relevance` · `price_asc` · `price_desc` · `newest` · `rating`) |
| GET    | `/products/categories`                           | Categories with counts                                                                       |
| GET    | `/products/:slug`                                | Product details                                                                              |
| GET    | `/cart`                                          | Current cart with live prices, totals and reconciliation `notices`                           |
| POST   | `/cart/items` `{ productId, quantity? }`         | Add (merges with an existing line)                                                           |
| PATCH  | `/cart/items/:productId` `{ quantity }`          | Set quantity (1 … min(stock, 20))                                                            |
| DELETE | `/cart/items/:productId`                         | Remove a line (idempotent)                                                                   |
| DELETE | `/cart`                                          | Empty the cart                                                                               |
| POST   | `/auth/register` `{ name, email, password }`     | Create an account and sign in (sets the `sid` cookie, merges the guest cart)                 |
| POST   | `/auth/login` `{ email, password }`              | Sign in (merges the guest cart)                                                              |
| POST   | `/auth/logout`                                   | Sign out (revokes the session)                                                               |
| GET    | `/auth/me`                                       | Current user, or `{ user: null }` for guests                                                 |
| GET    | `/orders?page=&limit=` 🔒                        | The signed-in user's order history, newest first                                             |
| POST   | `/orders` 🔒 + header `Idempotency-Key`          | Place an order from the cart → `201` (or `200` replay)                                       |
| GET    | `/orders/:orderNumber` 🔒                        | Order summary (only for the account that placed it)                                          |

🔒 needs a signed-in account (`401 UNAUTHENTICATED` otherwise).

**Error codes:**

| Code                                                                                                    | Status |
| ------------------------------------------------------------------------------------------------------- | ------ |
| `VALIDATION_ERROR`, `INVALID_JSON`, `EMPTY_CART`, `CART_FULL`                                           | 400    |
| `UNAUTHENTICATED`, `INVALID_CREDENTIALS`                                                                | 401    |
| `NOT_FOUND`                                                                                             | 404    |
| `EMAIL_TAKEN`                                                                                           | 409    |
| `OUT_OF_STOCK`, `QUANTITY_UNAVAILABLE`, `INSUFFICIENT_STOCK`, `PRICE_CHANGED`, `IDEMPOTENCY_KEY_REUSED` | 409    |
| `RATE_LIMITED`                                                                                          | 429    |

Interactive docs are at `/api/docs`, and the raw spec is at `/api/openapi.json`.

---

## Project structure

```
├─ apps/
│  ├─ api/                    Express API
│  │  ├─ src/
│  │  │  ├─ config/           env (zod-validated), logger, Database class
│  │  │  ├─ core/             AppError hierarchy, BaseRepository, BaseController
│  │  │  ├─ middleware/       validate, authenticate, cartSession, rateLimit, errorHandler
│  │  │  ├─ modules/          auth/ · products/ · cart/ · orders/ (model, repository, service, controller, routes, schemas)
│  │  │  ├─ seed/             demo catalogue + seeding CLI
│  │  │  ├─ docs/openapi.js   OpenAPI 3.1 spec
│  │  │  ├─ container.js      composition root (dependency injection)
│  │  │  ├─ app.js            app factory (used by server, tests, e2e)
│  │  │  └─ server.js         bootstrap + graceful shutdown
│  │  └─ tests/               unit/ + integration/
│  └─ web/                    React app
│     ├─ public/images/       generated SVG product art (scripts/generate-product-art.mjs)
│     └─ src/
│        ├─ api/              fetch client (ApiError) + endpoints
│        ├─ hooks/            TanStack Query hooks (auth, products, cart w/ optimistic updates, orders)
│        ├─ components/       layout (header, footer) + ui kit (Button, QtyStepper, Toast, …)
│        ├─ features/         auth/ · products/ · cart/ · checkout/ · orders/
│        ├─ lib/              money formatting, optimistic cart math, idempotency key
│        └─ test/             MSW fake API, fixtures, render helper
├─ packages/shared/           PricingCalculator, constants, checkout and auth Zod schemas
├─ e2e/                       Playwright specs + isolated test server
└─ docs/                      architecture.md, postman_collection.json, screenshots/
```

---

## Design decisions

- **Guest browsing, account checkout.** Guests can browse and fill a cart (no sign-up wall), but placing an order needs an account. On sign-in the guest cart is merged into the account cart: quantities are added, then clamped to stock. Signed-in carts are keyed by account, so they follow the customer across devices; signing out leaves nothing behind on a shared computer.
- **Opaque server-side sessions, not JWTs.** A random 256-bit token in an httpOnly, SameSite cookie; the database stores only its SHA-256 hash. Sign-out deletes the session, so it is revoked immediately (a JWT would stay valid until it expires). Passwords use scrypt with a per-user salt; hashes are self-describing, so the cost can be raised later.
- **Server-side cart keyed by an httpOnly cookie.** The cart survives reloads and can't be tampered with from JavaScript. The cart stores only product ids and quantities. **Prices always come from the database**, so a client can never set what it pays. The validation layer rejects unknown fields such as `pricePaise`.
- **Money as integer paise.** This avoids floating-point errors. GST is rounded half-up once, at the subtotal level.
- **One pricing engine in two places.** `PricingCalculator` lives in `@zetmart/shared`. The API uses it for authoritative totals, and the UI uses it for instant optimistic totals. They can't disagree.
- **Order placement is a single MongoDB transaction:** check stock, reserve it atomically (`stock ≥ qty` conditional `$inc`), snapshot prices, create the order, clear the cart. Any failure rolls everything back.
- **Idempotency** comes from a client-generated key with a unique index. A sequential retry replays the order. A concurrent duplicate is resolved inside the transaction retry, or through the unique index.
- **Order privacy.** Orders are only visible to the account that placed them. Other accounts get `404`, not `403`, so order numbers can't be probed. Order numbers are random and non-sequential.
- **Embedded MongoDB for zero-setup development.** The same code path connects to any real cluster through `MONGODB_URI`.
- **No UI kit.** A small custom design system (CSS variables plus CSS Modules) keeps the bundle small and the look distinctive.

## Configuration

All variables are optional. See [`.env.example`](.env.example).

| Variable                   | Default         | Purpose                                                                      |
| -------------------------- | --------------- | ---------------------------------------------------------------------------- |
| `PORT`                     | `4000`          | API port                                                                     |
| `MONGODB_URI`              | _(embedded)_    | MongoDB connection string (replica set)                                      |
| `NODE_ENV`                 | `development`   | `production` enables `Secure` cookies and JSON logs                          |
| `CORS_ORIGIN`              | –               | Comma-separated origins, only needed if web and API are on different origins |
| `LOG_LEVEL`                | `info`          | pino log level                                                               |
| `RATE_LIMIT_PER_MIN`       | `300`           | Requests per minute per IP (all API routes)                                  |
| `ORDER_RATE_LIMIT_PER_MIN` | `20`            | Order placements per minute per IP                                           |
| `AUTH_RATE_LIMIT_PER_MIN`  | `10`            | Sign-in and sign-up attempts per minute per IP                               |
| `TRUST_PROXY`              | `1`             | Reverse proxies in front of the API (`2` behind Vercel → Render)             |
| `WEB_DIST_DIR`             | `apps/web/dist` | Built React app served by Express                                            |

In production `MONGODB_URI` is required: the API refuses to start without it.

## Deployment

```mermaid
flowchart LR
  B[Browser] -->|"https://…vercel.app"| V[Vercel<br/>React build + CDN]
  V -->|"/api/* rewrite"| R[Render<br/>Express API]
  R --> A[(MongoDB Atlas<br/>M0 replica set)]
```

| Piece    | Service                   | Config file                                    |
| -------- | ------------------------- | ---------------------------------------------- |
| Frontend | Vercel (static + CDN)     | [`apps/web/vercel.json`](apps/web/vercel.json) |
| API      | Render web service (free) | [`render.yaml`](render.yaml)                   |
| Database | MongoDB Atlas M0 (free)   | `MONGODB_URI` secret on Render                 |

**Why `/api` is proxied through Vercel:** the browser only ever talks to the Vercel
domain, so the session and cart cookies are first-party (`SameSite=Lax`). Calling
`onrender.com` directly from `vercel.app` would need third-party cookies, which
Safari and Firefox block. No CORS is needed either.

**Steps** (one time):

1. **Atlas:** create a free M0 cluster (AWS, Singapore), a database user, and allow
   network access from `0.0.0.0/0` (Render's free tier has no fixed IPs). Copy the
   `mongodb+srv://…/zetmart` connection string, then seed it from your machine:
   `MONGODB_URI="mongodb+srv://…/zetmart" npm run seed`.
2. **Render:** _New → Blueprint_, pick this repository, and paste `MONGODB_URI` when
   asked. Health check: `/api/v1/health`.
3. **Vercel:** set the Render URL as the `/api` rewrite destination in `apps/web/vercel.json`,
   then _Add New → Project_, import the repository and choose **web → Import single project** (Root Directory `apps/web`; settings come from its `vercel.json`).
4. **Verify:** `BASE_URL=https://<your-app>.vercel.app npm run e2e`.

Both services redeploy automatically on every push to `main`.

**Free-tier note:** Render's free instance sleeps after 15 minutes without traffic, so the
first request after a pause can take about a minute while it wakes up.

## Future improvements

- Email verification, password reset and "sign out of all devices"
- Saved addresses and an account profile page
- Payment gateway integration (Razorpay/Stripe) with webhook-driven order status
- Admin panel for catalogue and stock management; order status workflow
- Email/SMS order confirmations via a queue
- Product images on a CDN, full-text search (Atlas Search), product variants
- Redis-backed rate limiting for multi-instance deployments

---

_Built for the Zetwerk Software Development Intern assignment. Brands and products are fictional._
