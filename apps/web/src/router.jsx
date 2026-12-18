import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout.jsx';

// Route-level code splitting: each page is its own chunk.
const ProductListPage = lazy(() => import('./features/products/ProductListPage.jsx'));
const ProductDetailPage = lazy(() => import('./features/products/ProductDetailPage.jsx'));
const CartPage = lazy(() => import('./features/cart/CartPage.jsx'));
const CheckoutPage = lazy(() => import('./features/checkout/CheckoutPage.jsx'));
const OrderConfirmationPage = lazy(() => import('./features/orders/OrderConfirmationPage.jsx'));
const NotFoundPage = lazy(() => import('./features/NotFoundPage.jsx'));

export const routes = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/products" replace /> },
      { path: 'products', element: <ProductListPage /> },
      { path: 'products/:slug', element: <ProductDetailPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'orders/:orderNumber', element: <OrderConfirmationPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
