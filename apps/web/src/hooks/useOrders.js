import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ordersApi } from '../api/endpoints.js';
import { cartKey, CART_SCOPE } from './useCart.js';

export const orderKey = (orderNumber) => ['order', orderNumber];

/** @param {string} orderNumber */
export function useOrder(orderNumber) {
  return useQuery({
    queryKey: orderKey(orderNumber),
    queryFn: ({ signal }) => ordersApi.get(orderNumber, signal),
    enabled: Boolean(orderNumber),
    staleTime: Infinity,
    retry: (count, error) => error?.status !== 404 && count < 2,
  });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ordersApi.place,
    // Same scope as cart mutations: waits for any pending quantity change first.
    scope: CART_SCOPE,
    onSuccess: (order) => {
      queryClient.setQueryData(orderKey(order.orderNumber), order);
    },
    onError: (error) => {
      // Stock or price changed: refresh the cart so the summary shows reality.
      if (error?.status === 409 || error?.code === 'EMPTY_CART') {
        queryClient.invalidateQueries({ queryKey: cartKey });
      }
    },
  });
}
