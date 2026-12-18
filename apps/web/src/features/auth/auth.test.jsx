import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../../test/renderApp.jsx';
import { TEST_ACCOUNT, db, signIn } from '../../test/server.js';

beforeEach(() => db.reset());

const fillLogin = async (user, { email, password }) => {
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByTestId('login-submit'));
};

describe('signing in to check out', () => {
  it('sends a guest from checkout to sign in, then straight back with the cart kept', async () => {
    db.cart = [{ productId: '64b000000000000000000001', quantity: 1 }];
    const user = userEvent.setup();
    const { router } = renderApp('/checkout');

    await screen.findByRole('heading', { name: 'Sign in' });
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByTestId('checkout-signin-notice')).toHaveTextContent(
      'Your cart is saved and moves to your account',
    );

    // Wrong password: a clear, non-revealing message.
    await fillLogin(user, { email: TEST_ACCOUNT.email, password: 'not-my-password1' });
    expect(await screen.findByTestId('auth-error')).toHaveTextContent(
      'Incorrect email or password.',
    );

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), TEST_ACCOUNT.password);
    await user.click(screen.getByTestId('login-submit'));

    await screen.findByRole('heading', { name: 'Checkout' });
    expect(router.state.location.pathname).toBe('/checkout');
    expect(screen.getByLabelText('Full name')).toHaveValue('Asha Rao');
    expect(await screen.findByText('Welcome back, Asha!')).toBeInTheDocument();
    expect(screen.getByTestId('account-menu')).toHaveTextContent('Hi, Asha');
  });

  it('validates the sign-in form before calling the API', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Sign in' });
    await user.click(screen.getByTestId('login-submit'));

    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });
});

describe('creating an account', () => {
  it('checks the password policy and duplicate emails, then signs the new user in', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });

    await user.type(screen.getByLabelText('Full name'), 'Ravi Kumar');
    await user.type(screen.getByLabelText('Email'), TEST_ACCOUNT.email);
    await user.type(screen.getByLabelText('Password'), 'weakpass');
    await user.click(screen.getByTestId('register-submit'));
    expect(await screen.findByText('Password must contain a number')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'Lathe2026');
    await user.click(screen.getByTestId('register-submit'));
    expect(
      await screen.findByText('An account with this email already exists. Sign in instead.'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'ravi@example.com');
    await user.click(screen.getByTestId('register-submit'));

    expect(await screen.findByText('Welcome to ZetMart, Ravi!')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/products'));
    expect(screen.getByTestId('account-menu')).toHaveTextContent('Hi, Ravi');
  });
});

describe('account menu', () => {
  it('shows "Sign in" to guests and signs a user out', async () => {
    signIn();
    const user = userEvent.setup();
    const { router } = renderApp('/orders');

    await user.click(await screen.findByTestId('account-menu'));
    expect(screen.getByText(TEST_ACCOUNT.email)).toBeInTheDocument();
    await user.click(screen.getByTestId('sign-out'));

    expect(await screen.findByTestId('header-signin')).toHaveTextContent('Sign in');
    expect(router.state.location.pathname).toBe('/products');
    expect(await screen.findByText('You have signed out.')).toBeInTheDocument();
    expect(db.currentUser).toBeNull();
  });
});

describe('my orders', () => {
  it('lists past orders and links to each summary', async () => {
    signIn();
    db.orders.set('ZW-20261218-PAST01', {
      orderNumber: 'ZW-20261218-PAST01',
      status: 'PLACED',
      placedAt: '2026-12-18T10:00:00.000Z',
      items: [
        {
          productId: '64b000000000000000000001',
          name: 'Voltforge 650W Impact Drill',
          image: null,
          quantity: 2,
        },
      ],
      totals: { itemCount: 2, subtotal: 699800, tax: 125964, shipping: 0, grandTotal: 825764 },
    });
    renderApp('/orders');

    const row = await screen.findByTestId('order-row');
    expect(within(row).getByRole('link', { name: 'ZW-20261218-PAST01' })).toHaveAttribute(
      'href',
      '/orders/ZW-20261218-PAST01',
    );
    expect(row.textContent.replace(/\s/g, ' ')).toContain('₹8,257.64');
    expect(row).toHaveTextContent('2 items');
  });

  it('shows an empty state for a new account', async () => {
    signIn();
    renderApp('/orders');
    expect(await screen.findByText('No orders yet')).toBeInTheDocument();
  });

  it('sends guests to sign in', async () => {
    const { router } = renderApp('/orders');
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(router.state.location.pathname).toBe('/login');
  });
});
