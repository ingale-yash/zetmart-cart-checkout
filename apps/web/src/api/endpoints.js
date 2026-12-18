import { apiRequest } from './client.js';

/** @param {Record<string, string | number | undefined>} params */
const toQuery = (params) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
};

export const productsApi = {
  list: (params, signal) => apiRequest(`/products${toQuery(params)}`, { signal }),
  categories: (signal) => apiRequest('/products/categories', { signal }),
  get: (slug, signal) => apiRequest(`/products/${encodeURIComponent(slug)}`, { signal }),
};

export const cartApi = {
  get: (signal) => apiRequest('/cart', { signal }),
  addItem: ({ productId, quantity }) =>
    apiRequest('/cart/items', { method: 'POST', body: { productId, quantity } }),
  updateItem: ({ productId, quantity }) =>
    apiRequest(`/cart/items/${productId}`, { method: 'PATCH', body: { quantity } }),
  removeItem: ({ productId }) => apiRequest(`/cart/items/${productId}`, { method: 'DELETE' }),
  clear: () => apiRequest('/cart', { method: 'DELETE' }),
};

export const ordersApi = {
  place: ({ idempotencyKey, ...body }) =>
    apiRequest('/orders', {
      method: 'POST',
      body,
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  get: (orderNumber, signal) =>
    apiRequest(`/orders/${encodeURIComponent(orderNumber)}`, { signal }),
  list: (params, signal) => apiRequest(`/orders${toQuery(params)}`, { signal }),
};

export const authApi = {
  me: (signal) => apiRequest('/auth/me', { signal }),
  register: (body) => apiRequest('/auth/register', { method: 'POST', body }),
  login: (body) => apiRequest('/auth/login', { method: 'POST', body }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
};
