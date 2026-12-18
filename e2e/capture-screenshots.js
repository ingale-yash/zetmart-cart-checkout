/**
 * Regenerates the README screenshots in docs/screenshots from a running app.
 *
 *   npm run build && npm start          # or any deployed URL
 *   BASE_URL=http://localhost:4000 node e2e/capture-screenshots.js
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4000';
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const DRILL = '/products/voltforge-650w-impact-drill-13mm';

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
await mkdir(OUT_DIR, { recursive: true });
const shot = (page, name) => page.screenshot({ path: path.join(OUT_DIR, `${name}.png`) });

try {
  const desktop = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    locale: 'en-IN',
  });
  const page = await desktop.newPage();

  await page.goto(`${BASE_URL}/products`);
  await page.getByTestId('product-card').first().waitFor();
  await shot(page, '01-product-listing');

  await page.goto(`${BASE_URL}${DRILL}`);
  await page.getByTestId('add-to-cart').click();
  await page.getByTestId('cart-drawer').waitFor();
  await page.waitForTimeout(400); // let the slide-in animation settle
  await shot(page, '03-cart-drawer');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await shot(page, '02-product-details');

  await page.goto(`${BASE_URL}/products?search=gloves`);
  await page.getByTestId('add-to-cart').first().click();
  await page.goto(`${BASE_URL}/cart`);
  await page.getByTestId('cart-line').nth(1).waitFor();
  await shot(page, '04-cart');

  await page.goto(`${BASE_URL}/checkout`);
  await page.getByTestId('place-order').click(); // show validation errors
  await shot(page, '05-checkout-validation');

  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Email', { exact: true }).fill('asha.rao@example.com');
  await page.getByLabel('Mobile number').fill('9876543210');
  await page
    .getByLabel('Address line 1', { exact: true })
    .fill('42, 2nd Cross, Peenya Industrial Area');
  await page.getByLabel('City').fill('Bengaluru');
  await page.getByLabel('State / UT').selectOption('Karnataka');
  await page.getByLabel('PIN code').fill('560058');
  await page.getByTestId('place-order').click();
  await page.getByTestId('order-confirmation').waitFor();
  await shot(page, '06-order-summary');

  const mobile = await browser.newContext({ ...devices['Pixel 7'], locale: 'en-IN' });
  const mPage = await mobile.newPage();
  await mPage.goto(`${BASE_URL}/products`);
  await mPage.getByTestId('product-card').first().waitFor();
  await shot(mPage, '07-mobile-listing');
} finally {
  await browser.close();
}
