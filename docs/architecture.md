# Architecture

## High-level view

```mermaid
flowchart LR
  subgraph Browser
    UI["React 19 SPA<br/>React Router · TanStack Query<br/>React Hook Form + Zod"]
  end
  subgraph Server["Node.js 22 · Express 5"]
    MW["Middleware<br/>helmet · rate-limit · pino-http<br/>authenticate (sid) · cartSession · zod validate"]
    C["Controllers"]
    S["Services<br/>(business rules)"]
    R["Repositories<br/>(BaseRepository)"]
    P["PricingCalculator<br/>(@zetmart/shared)"]
  end
  DB[("MongoDB<br/>replica set")]
  UI -- "/api/v1 JSON + httpOnly sid / cartId cookies" --> MW --> C --> S --> R --> DB
  S --> P
  UI -. "same calculator for<br/>optimistic totals" .-> P
```

In production Express serves the built React app **and** the API from one
origin, so the session and cart cookies are first-party (`SameSite=Lax`,
`HttpOnly`, `Secure`). In development Vite proxies `/api` to Express.

## Accounts and sessions

| Who       | Cart key                | Can place orders?                 |
| --------- | ----------------------- | --------------------------------- |
| Guest     | random UUID in `cartId` | No: checkout asks them to sign in |
| Signed in | `user:<userId>`         | Yes; orders belong to the account |

- `authenticate` middleware turns the `sid` cookie into `req.user` (or `null`) on
  every request; `requireAuth` guards the orders routes.
- Sign-in/sign-up creates a `Session` document holding the SHA-256 of a random
  256-bit token (the token itself only lives in the cookie), then **merges the
  guest cart** into the account cart: quantities add up, then clamp to stock.
- Sign-out deletes the session (instant revocation) and clears the cookie; the
  account cart stays with the account, so a shared computer shows an empty cart.
- Passwords: scrypt (N=2¹⁴, r=8, p=5: OWASP-listed, 16 MiB per hash, at most 2 at once so a burst of sign-ins cannot exhaust a small instance; 16-byte salt) via `PasswordHasher`, with
  self-describing hashes. Sign-in always runs a hash comparison, so timing and
  error messages don't reveal which emails are registered. Sign-in and sign-up
  are rate limited per IP.

## Layers (OOP, dependency-injected)

| Layer         | Responsibility                                                | Example                              |
| ------------- | ------------------------------------------------------------- | ------------------------------------ |
| Routes        | URL → middleware chain → controller method                    | `cart.routes.js`                     |
| Validation    | Zod schemas; strict objects reject unknown keys               | `cart.schemas.js`, `@zetmart/shared` |
| Controller    | Thin HTTP adapter (`BaseController` auto-binds + wraps async) | `CartController`                     |
| Service       | Business rules, no HTTP/Express knowledge                     | `CartService`, `OrderService`        |
| Repository    | Persistence; extends abstract `BaseRepository`                | `ProductRepository.decrementStock()` |
| Domain helper | Pure, shared pricing rules                                    | `PricingCalculator`                  |
| Errors        | `AppError` hierarchy → one JSON error envelope                | `InsufficientStockError`             |

`src/container.js` is the composition root: it constructs every class and
injects dependencies through constructors. Unit tests replace repositories
with in-memory fakes (see `tests/unit/CartService.test.js`).

## Data model

```mermaid
erDiagram
  PRODUCT {
    ObjectId _id
    string sku "unique"
    string slug "unique"
    string category "enum"
    int pricePaise
    int mrpPaise
    int stock
    array specs
  }
  USER {
    ObjectId _id
    string name
    string email "unique, lower-case"
    string passwordHash "scrypt, never selected by default"
  }
  SESSION {
    string tokenHash "unique, SHA-256 of cookie token"
    ObjectId user
    date expiresAt "TTL index"
  }
  CART {
    string cartId "unique: guest UUID or user:<id>"
    array items "productId + quantity only"
    date expiresAt "TTL index"
  }
  ORDER {
    string orderNumber "unique, ZW-YYYYMMDD-XXXXXX"
    string idempotencyKey "unique"
    ObjectId user "owner; index (user, createdAt)"
    string sessionId "cart it was created from"
    array items "price snapshot"
    object customer
    object shippingAddress
    object totals
    string status
  }
  USER ||--o{ SESSION : "signed in via"
  USER ||--o{ ORDER : places
  CART }o--o{ PRODUCT : references
  ORDER }o--o{ PRODUCT : snapshots
```

- **Money is stored as integer paise**, so there's no floating-point drift. GST is rounded half-up once, on the subtotal.
- **Carts store no prices.** Every read re-prices from live products and reconciles against stock. Quantities are clamped and missing or sold-out items are removed, with `notices` explaining what changed.
- **Orders snapshot** name, SKU, unit price and line totals, so later price changes never alter a placed order.

## Order placement (one MongoDB transaction)

```mermaid
sequenceDiagram
  participant UI
  participant API as OrderService
  participant DB as MongoDB
  UI->>API: POST /orders (Idempotency-Key, customer, address, expectedGrandTotal)
  API->>DB: find order by Idempotency-Key
  alt key already used by this account
    API-->>UI: 200 same order (Idempotent-Replayed: true)
  end
  API->>DB: startTransaction
  API->>DB: re-check key · load cart · load products
  API->>API: stock check, price total, compare expectedGrandTotal
  loop each line
    API->>DB: updateOne({_id, stock ≥ qty}, {$inc: {stock: -qty}})
  end
  API->>DB: insert order snapshot · clear cart
  API->>DB: commit (or abort on any error)
  API-->>UI: 201 order
```

Guarantees, each covered by an integration test:

| Scenario                                            | Result                                                                                                    |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Double click or network retry (same key)            | One order. The retry gets the same order back.                                                            |
| Two concurrent submits with the same key            | Write conflict, then the transaction is retried and sees the committed order, so both get the same order. |
| Two customers race for the last units               | Atomic conditional decrement means one wins and the other gets `409 INSUFFICIENT_STOCK`.                  |
| One line is short on stock                          | The whole transaction aborts. No partial stock change, and the cart is kept.                              |
| Price changed after the customer reviewed the order | `409 PRICE_CHANGED`. The UI refreshes the summary.                                                        |

## Frontend state

- **Server state** (current user, products, cart, orders) lives in TanStack Query; the
  server is the source of truth. A 401 from any request marks the user as signed out,
  and `RequireAuth` sends guests from account pages to `/login`, then back.
- **Optimistic cart updates.** A quantity change updates the UI instantly, using the same `PricingCalculator` the API uses, so totals match exactly. The PATCH is debounced, which means rapid clicks send one request. All cart mutations share one mutation scope, so they run in order.
- **Errors** roll back by refetching the authoritative cart and showing a toast.
- **Forms** use React Hook Form with the _same_ Zod schema the API validates with.
