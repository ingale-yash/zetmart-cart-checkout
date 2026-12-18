import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout.jsx';
import { RequireAuth } from './features/auth/RequireAuth.jsx';

// Route-level code splitting: each page is its own chunk.
const ProductListPage = lazy(() => import('./features/products/ProductListPage.jsx'));
const ProductDetailPage = lazy(() => import('./features/products/ProductDetailPage.jsx'));
const CartPage = lazy(() => import('./features/cart/CartPage.jsx'));
const CheckoutPage = lazy(() => import('./features/checkout/CheckoutPage.jsx'));
const OrderConfirmationPage = lazy(() => import('./features/orders/OrderConfirmationPage.jsx'));
const MyOrdersPage = lazy(() => import('./features/orders/MyOrdersPage.jsx'));
const LoginPage = lazy(() => import('./features/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./features/auth/RegisterPage.jsx'));
const NotFoundPage = lazy(() => import('./features/NotFoundPage.jsx'));

/** Pages that belong to an account: guests are sent to sign in first. */
const signedIn = (page) => <RequireAuth>{page}</RequireAuth>;

export const routes = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/products" replace /> },
      { path: 'products', element: <ProductListPage /> },
      { path: 'products/:slug', element: <ProductDetailPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'checkout', element: signedIn(<CheckoutPage />) },
      { path: 'orders', element: signedIn(<MyOrdersPage />) },
      { path: 'orders/:orderNumber', element: signedIn(<OrderConfirmationPage />) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
