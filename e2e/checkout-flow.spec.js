import { expect, test } from '@playwright/test';

/**
 * Full purchase journey, exactly as described in the README "Sample test flow":
 * browse → filter → product details → add to cart → update/remove → checkout
 * (validation, then success) → order summary → cart emptied.
 */

const money = (s) => Number(s.replace(/[^\d.]/g, ''));
const PASSWORD = 'Workshop42';
/** Unique per run, so specs also work against a shared deployed environment. */
const uniqueEmail = (label) =>
  `${label}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`;

/** Create an account from the sign-in page (keeps the "return to" target). */
async function createAccount(page, { name = 'Asha Rao', email = uniqueEmail('asha') } = {}) {
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByTestId('register-submit').click();
  return email;
}

test.beforeEach(async ({ request, baseURL }) => {
  // Only the local E2E server exposes the reset hook.
  if (!process.env.BASE_URL) {
    const res = await request.post(`${baseURL}/__e2e__/reset`);
    expect(res.ok()).toBeTruthy();
  }
});

test('customer can browse, build a cart and place an order', async ({ page }) => {
  // 1. Product listing
  await page.goto('/');
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByTestId('product-card').first()).toBeVisible();
  expect(await page.getByTestId('product-card').count()).toBe(12); // first page of 18

  // 2. Filter by category and search
  await page.getByRole('button', { name: /^Power Tools/ }).click();
  await expect(page).toHaveURL(/category=Power\+Tools/);
  await expect(page.getByTestId('product-card')).toHaveCount(4);

  // 3. Product details page
  await page.getByRole('link', { name: 'Voltforge 650W Impact Drill, 13 mm Keyed Chuck' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Voltforge 650W Impact Drill/);
  await expect(page.getByRole('table')).toContainText('650 W');

  // 4. Add 2 to cart → drawer opens, badge shows 2
  await page.getByRole('button', { name: /Increase quantity of Voltforge/ }).click();
  await page.getByRole('button', { name: /Add Voltforge 650W Impact Drill.* to cart/ }).click();
  const drawer = page.getByTestId('cart-drawer');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByTestId('cart-line')).toHaveCount(1);
  await expect(page.getByTestId('cart-count')).toHaveText('2');
  await drawer.getByRole('button', { name: 'Close cart' }).click();

  // 5. Add a second, different product via search
  const search = page.getByRole('searchbox', { name: 'Search products' });
  await search.fill('gloves');
  await search.press('Enter');
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('button', { name: /Add Kavach Cut-Resistant Gloves.* to cart/ }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('3');

  // 6. Cart page: update quantity and verify totals change dynamically
  await drawer.getByRole('link', { name: 'View cart' }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  // 2 × ₹3,499 + ₹349 = ₹7,347 → free shipping
  await expect(page.getByTestId('summary-subtotal')).toHaveText(/7,347\.00/);
  await expect(page.getByTestId('summary-shipping')).toHaveText('FREE');

  const gloves = page.getByTestId('cart-line').filter({ hasText: 'Kavach Cut-Resistant Gloves' });
  const saved = page.waitForResponse(
    (r) => r.url().includes('/cart/items/') && r.request().method() === 'PATCH',
  );
  await gloves.getByRole('button', { name: /Increase quantity/ }).click();
  await expect(page.getByTestId('summary-subtotal')).toHaveText(/7,696\.00/);
  await saved; // the debounced save reached the server (matters on a real network)

  // 7. Remove the drill → below free-shipping threshold, shipping charged
  const drill = page.getByTestId('cart-line').filter({ hasText: 'Voltforge' });
  await drill.getByRole('button', { name: /Remove .* from cart/ }).click();
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await expect(page.getByTestId('summary-subtotal')).toHaveText(/698\.00/);
  await expect(page.getByTestId('summary-shipping')).toHaveText(/149\.00/);
  // Totals are the server's numbers after the round-trip too.
  await page.reload();
  await expect(page.getByTestId('summary-total')).toHaveText(/972\.64/);

  // 8. Checkout needs an account: sign up, then come straight back with the cart kept
  await page.getByTestId('proceed-to-checkout').click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId('checkout-signin-notice')).toBeVisible();
  const email = await createAccount(page);
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByTestId('account-menu')).toHaveText(/Hi, Asha/);
  await expect(page.getByLabel('Full name')).toHaveValue('Asha Rao');
  await expect(page.getByLabel('Email')).toHaveValue(email);
  await expect(page.getByTestId('summary-total')).toHaveText(/972\.64/);

  // Validation errors first
  await page.getByLabel('Full name').fill('');
  await page.getByTestId('place-order').click();
  await expect(page.getByText('Full name is required')).toBeVisible();
  await expect(page.getByText('Enter a valid 6-digit PIN code')).toBeVisible();

  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Mobile number').fill('12345');
  await page.getByLabel('Address line 1').fill('42, 2nd Cross, Peenya Industrial Area');
  await page.getByLabel('City').fill('Bengaluru');
  await page.getByLabel('PIN code').fill('560058');
  await page.getByLabel('State / UT').selectOption('Karnataka');
  await page.getByTestId('place-order').click();
  await expect(page.getByText('Enter a valid 10-digit Indian mobile number')).toBeVisible();
  await page.getByLabel('Mobile number').fill('9876543210');

  const total = money(await page.getByTestId('summary-total').innerText());
  await page.getByTestId('place-order').click();

  // 9. Order summary page
  await expect(page.getByTestId('order-confirmation')).toBeVisible();
  await expect(page).toHaveURL(/\/orders\/ZW-\d{8}-[A-Z0-9]{6}$/);
  await expect(page.getByText('Thank you, your order is placed!')).toBeVisible();
  await expect(page.getByTestId('order-item')).toHaveCount(1);
  expect(money(await page.getByTestId('summary-total').innerText())).toBe(total);
  await expect(page.getByText('Bengaluru, Karnataka 560058')).toBeVisible();

  // Reloading the order page still works (fetched from the API).
  await page.reload();
  await expect(page.getByTestId('order-number')).toHaveText(/ZW-\d{8}-[A-Z0-9]{6}/);

  // 10. Cart is now empty
  await expect(page.getByTestId('cart-count')).toHaveCount(0);
  await page.goto('/cart');
  await expect(page.getByText('Your cart is empty')).toBeVisible();

  // Checkout with an empty cart redirects back to the cart.
  await page.goto('/checkout');
  await expect(page).toHaveURL(/\/cart$/);

  // 11. The order appears in "My orders"
  await page.getByTestId('account-menu').click();
  await page.getByRole('link', { name: 'My orders' }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByTestId('order-row')).toHaveCount(1);
  await expect(page.getByTestId('order-row')).toContainText(/972\.64/);
});

test('accounts: cart follows the account, sign-out keeps it private, orders are private', async ({
  page,
  browser,
}) => {
  // Sign up from the header and fill the cart.
  await page.goto('/products/circuitry-labs-esp32-devkit-v1');
  await page.getByTestId('header-signin').click();
  const email = await createAccount(page, { name: 'Ravi Kumar' });
  await expect(page).toHaveURL(/\/products\/circuitry-labs-esp32-devkit-v1$/);
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Close cart' }).click();

  // Sign out: the next person on this computer sees an empty cart.
  await page.getByTestId('account-menu').click();
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('header-signin')).toBeVisible();
  await expect(page.getByTestId('cart-count')).toHaveCount(0);

  // A guest adds something, then signs back in: both carts merge.
  await page.goto('/products/kavach-cut-resistant-gloves-level-5');
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Close cart' }).click();
  await page.getByTestId('header-signin').click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong-password-1');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('auth-error')).toHaveText(/Incorrect email or password/);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('account-menu')).toHaveText(/Hi, Ravi/);
  await expect(page.getByTestId('cart-count')).toHaveText('2');

  // Place the order.
  await page.goto('/checkout');
  await page.getByLabel('Mobile number').fill('9876543210');
  await page.getByLabel('Address line 1').fill('Plot 7, MIDC Bhosari');
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('PIN code').fill('411026');
  await page.getByLabel('State / UT').selectOption('Maharashtra');
  await page.getByTestId('place-order').click();
  await expect(page.getByTestId('order-confirmation')).toBeVisible();
  const orderUrl = page.url();

  // Another customer, in a separate browser, cannot open this order.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto(orderUrl);
  await expect(otherPage).toHaveURL(/\/login$/); // guests must sign in
  await createAccount(otherPage, { name: 'Meera Iyer' });
  await expect(otherPage.getByText('Order not found')).toBeVisible();
  await other.close();
});

test('out-of-stock products cannot be added and stock limits are enforced', async ({ page }) => {
  await page.goto('/products/shakti-32-in-1-precision-screwdriver-set');
  await expect(page.getByText('This item is currently out of stock')).toBeVisible();
  await expect(page.getByTestId('add-to-cart')).toHaveCount(0);

  // Rotary hammer has only 3 in stock.
  await page.goto('/products/torqon-800w-sds-plus-rotary-hammer');
  await expect(page.getByText('Only 3 left')).toBeVisible();
  const plus = page.getByRole('button', { name: /Increase quantity of Torqon/ });
  await plus.click();
  await plus.click();
  await expect(plus).toBeDisabled();
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-count')).toHaveText('3');
  await page.getByRole('button', { name: 'Close cart' }).click();
  await expect(page.getByText(/3 already in your cart \(maximum available\)/)).toBeVisible();
});

test('unknown routes and products show friendly states', async ({ page }) => {
  await page.goto('/products/not-a-real-product');
  await expect(page.getByText('Product not found')).toBeVisible();
  await page.goto('/totally/unknown');
  await expect(page.getByText('Page not found')).toBeVisible();
  // Account pages send guests to sign in.
  await page.goto('/orders/ZW-20260101-AAAAAA');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/orders');
  await expect(page).toHaveURL(/\/login$/);
});
