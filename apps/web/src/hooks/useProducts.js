import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { productsApi } from '../api/endpoints.js';

export const productKeys = {
  list: (params) => ['products', 'list', params],
  detail: (slug) => ['products', 'detail', slug],
  categories: ['products', 'categories'],
};

/** @param {{ search?: string, category?: string, sort?: string, page?: number, limit?: number }} params */
export function useProducts(params) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: ({ signal }) => productsApi.list(params, signal),
    placeholderData: keepPreviousData, // keep the grid stable while filters change
  });
}

/** @param {string} slug */
export function useProduct(slug) {
  return useQuery({
    queryKey: productKeys.detail(slug),
    queryFn: ({ signal }) => productsApi.get(slug, signal),
    enabled: Boolean(slug),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: productKeys.categories,
    queryFn: ({ signal }) => productsApi.categories(signal),
    staleTime: 5 * 60_000,
  });
}
