import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp.jsx';
import { db, signIn } from '../test/server.js';

/** Text content with normalised whitespace (Intl may emit narrow spaces). */
const text = (el) => el.textContent.replace(/\s/g, ' ');

beforeEach(() => db.reset());

describe('product listing', () => {
  it('shows products with price, discount and stock state', async () => {
    renderApp('/products');
    const cards = await screen.findAllByTestId('product-card');
    expect(cards).toHaveLength(3);

    const drill = cards.find((c) => c.textContent.includes('Test Impact Drill'));
    expect(text(drill)).toContain('₹3,499');
    expect(text(drill)).toContain('22% off');
    expect(within(drill).getByText('In stock')).toBeInTheDocument();

    const set = cards.find((c) => c.textContent.includes('Test Screwdriver Set'));
    expect(within(set).getByRole('button', { name: /out of stock/i })).toBeDisabled();
  });

  it('filters by category through the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/products');
    await screen.findAllByTestId('product-card');
    await user.click(await screen.findByRole('button', { name: /Safety Gear/ }));
    await waitFor(() => expect(screen.getAllByTestId('product-card')).toHaveLength(1));
    expect(router.state.location.search).toBe('?category=Safety+Gear');
  });

  it('shows an empty state when nothing matches', async () => {
    renderApp('/products?search=nonexistent');
    expect(await screen.findByText('No products found')).toBeInTheDocument();
  });
});

describe('product detail + cart', () => {
  it('adds to cart, opens the drawer and updates the header badge', async () => {
    const user = userEvent.setup();
    renderApp('/products/test-impact-drill');
    expect(await screen.findByRole('heading', { name: 'Test Impact Drill' })).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Increase quantity of Test Impact Drill' }),
    );
    await user.click(screen.getByRole('button', { name: 'Add Test Impact Drill to cart' }));

    const drawer = await screen.findByTestId('cart-drawer');
    expect(within(drawer).getAllByTestId('cart-line')).toHaveLength(1);
    expect(text(within(drawer).getByTestId('drawer-subtotal'))).toBe('₹6,998.00');
    expect(screen.getByTestId('cart-count')).toHaveTextContent('2');
    expect(screen.getByText(/Added 2 × Test Impact Drill/)).toBeInTheDocument();
  });

  it('shows a not-found state for unknown products', async () => {
    renderApp('/products/does-not-exist');
    expect(await screen.findByText('Product not found')).toBeInTheDocument();
  });

  it('updates quantity with instant totals, then removes with undo', async () => {
    db.cart = [{ productId: '64b000000000000000000002', quantity: 1 }]; // gloves ₹349, stock 3
    const user = userEvent.setup();
    renderApp('/cart');

    const line = await screen.findByTestId('cart-line');
    expect(text(screen.getByTestId('summary-subtotal'))).toBe('₹349.00');

    await user.click(within(line).getByRole('button', { name: /Increase quantity/ }));
    // Optimistic: totals update immediately with the shared calculator.
    expect(text(screen.getByTestId('summary-subtotal'))).toBe('₹698.00');
    expect(text(screen.getByTestId('summary-tax'))).toBe('₹125.64');
    expect(text(screen.getByTestId('summary-shipping'))).toBe('₹149.00');
    expect(text(screen.getByTestId('summary-total'))).toBe('₹972.64');
    // …and the debounced PATCH reaches the server.
    await waitFor(() => expect(db.cart[0].quantity).toBe(2));

    // Max stock (3) disables the + button.
    await user.click(within(line).getByRole('button', { name: /Increase quantity/ }));
    expect(within(line).getByRole('button', { name: /Increase quantity/ })).toBeDisabled();

    await user.click(within(line).getByRole('button', { name: /Remove Test Safety Gloves/ }));
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await screen.findByTestId('cart-line')).toBeInTheDocument();
    await waitFor(() => expect(db.cart).toHaveLength(1));
  });

  it('saves a pending quantity change when the page is left before the debounce fires', async () => {
    db.cart = [{ productId: '64b000000000000000000002', quantity: 1 }];
    const user = userEvent.setup();
    renderApp('/cart');
    const line = await screen.findByTestId('cart-line');
    await user.click(within(line).getByRole('button', { name: /Increase quantity/ }));
    // Reload / tab close straight after the click: nothing sent yet…
    expect(db.cart[0].quantity).toBe(1);
    window.dispatchEvent(new Event('pagehide'));
    // …but leaving the page sends it immediately.
    await waitFor(() => expect(db.cart[0].quantity).toBe(2));
  });
});

describe('checkout', () => {
  beforeEach(() => signIn());

  it('redirects to the cart when the cart is empty', async () => {
    const { router } = renderApp('/checkout');
    await waitFor(() => expect(router.state.location.pathname).toBe('/cart'));
  });

  it('validates the form, places the order and shows the summary', async () => {
    db.cart = [{ productId: '64b000000000000000000001', quantity: 2 }]; // 2 × ₹3,499
    const user = userEvent.setup();
    const { router } = renderApp('/checkout');

    await screen.findByRole('heading', { name: 'Checkout' });
    // Contact details come prefilled from the account.
    expect(screen.getByLabelText('Full name')).toHaveValue('Asha Rao');
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');

    await user.clear(screen.getByLabelText('Full name'));
    await user.click(screen.getByTestId('place-order'));

    expect(await screen.findByText('Full name is required')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid 10-digit Indian mobile number')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid 6-digit PIN code')).toBeInTheDocument();
    expect(screen.getByText('Select a state')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Full name'), 'Asha Rao');
    await user.type(screen.getByLabelText('Mobile number'), '9876543210');
    await user.type(screen.getByLabelText('Address line 1'), '42 Peenya Industrial Area');
    await user.type(screen.getByLabelText('City'), 'Bengaluru');
    await user.type(screen.getByLabelText('PIN code'), '560058');
    await user.selectOptions(screen.getByLabelText('State / UT'), 'Karnataka');
    await user.click(screen.getByTestId('place-order'));

    expect(await screen.findByText('Thank you, your order is placed!')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/orders/ZW-20261218-TEST01');
    expect(screen.getByTestId('order-number')).toHaveTextContent('ZW-20261218-TEST01');
    // 6,998 + 18% GST (1,259.64) + free shipping
    expect(text(screen.getByTestId('summary-total'))).toBe('₹8,257.64');
    expect(screen.getAllByText(/Pay on delivery/).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('cart-count')).not.toBeInTheDocument();
  });
});
