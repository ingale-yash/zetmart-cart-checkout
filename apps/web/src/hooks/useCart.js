import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cartApi } from '../api/endpoints.js';
import { applyCartChange } from '../lib/cartMath.js';
import { useToast } from '../components/ui/Toast.jsx';

export const cartKey = ['cart'];
/** All cart-changing mutations share one scope so they run strictly in order. */
export const CART_SCOPE = { id: 'cart' };
const QUANTITY_DEBOUNCE_MS = 350;

export function useCart() {
  return useQuery({
    queryKey: cartKey,
    queryFn: ({ signal }) => cartApi.get(signal),
    staleTime: 15_000,
  });
}

/**
 * Write a server cart into the cache unless more cart mutations are still in
 * flight (their optimistic state would otherwise flicker back).
 */
function useCommitCart() {
  const queryClient = useQueryClient();
  return useCallback(
    (cart) => {
      const inFlight = queryClient.isMutating({
        predicate: (m) => m.options.scope?.id === CART_SCOPE.id,
      });
      if (inFlight <= 1) queryClient.setQueryData(cartKey, cart);
    },
    [queryClient],
  );
}

/** Refetch the authoritative cart and tell the user what went wrong. */
function useCartErrorHandler() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useCallback(
    (error) => {
      queryClient.invalidateQueries({ queryKey: cartKey });
      toast.error(error.message);
    },
    [queryClient, toast],
  );
}

export function useAddToCart() {
  const commit = useCommitCart();
  const onError = useCartErrorHandler();
  return useMutation({
    mutationFn: cartApi.addItem,
    scope: CART_SCOPE,
    onSuccess: commit,
    onError,
  });
}

/**
 * Remove a line optimistically and offer "Undo" in a toast. Callbacks live in
 * the mutation options (not per-call) so they still run after the removed
 * line's component has unmounted.
 */
export function useRemoveFromCart() {
  const queryClient = useQueryClient();
  const commit = useCommitCart();
  const onError = useCartErrorHandler();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ productId }) => cartApi.removeItem({ productId }),
    scope: CART_SCOPE,
    onMutate: async ({ productId }) => {
      await queryClient.cancelQueries({ queryKey: cartKey });
      queryClient.setQueryData(cartKey, (cart) =>
        applyCartChange(cart, (items) => items.filter((i) => i.productId !== productId)),
      );
    },
    onSuccess: (cart, { productId, quantity, name }) => {
      commit(cart);
      toast.info(`Removed ${name ?? 'item'} from your cart`, {
        action: {
          label: 'Undo',
          onClick: () =>
            cartApi
              .addItem({ productId, quantity })
              .then((restored) => queryClient.setQueryData(cartKey, restored))
              .catch((err) => toast.error(err.message)),
        },
      });
    },
    onError,
  });
}

export function useClearCart() {
  const commit = useCommitCart();
  const onError = useCartErrorHandler();
  return useMutation({ mutationFn: cartApi.clear, scope: CART_SCOPE, onSuccess: commit, onError });
}

/**
 * Quantity changes for one cart line: the UI (quantity, line total, cart
 * totals) updates instantly, while the server call is debounced so rapid
 * clicks on +/- send one request. Pending changes are flushed on unmount and
 * when the page is hidden (reload, tab close, app switch on mobile), so a
 * quick "+" then refresh never loses the change.
 *
 * @param {string} productId
 * @returns {(quantity: number) => void}
 */
export function useCartQuantity(productId) {
  const queryClient = useQueryClient();
  const commit = useCommitCart();
  const onError = useCartErrorHandler();
  const timer = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
  const pending = useRef(/** @type {number | null} */ (null));

  const { mutate } = useMutation({
    mutationFn: cartApi.updateItem,
    scope: CART_SCOPE,
    onSuccess: commit,
    onError,
  });

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const quantity = pending.current;
    pending.current = null;
    if (quantity === null) return;
    // Skip if the line was removed meanwhile (e.g. "+" then "Remove" quickly).
    const stillInCart = queryClient
      .getQueryData(cartKey)
      ?.items.some((i) => i.productId === productId);
    if (stillInCart) mutate({ productId, quantity });
  }, [mutate, productId, queryClient]);

  useEffect(() => flush, [flush]);

  useEffect(() => {
    // The page may be gone before the mutation queue runs, so send directly;
    // the request is `keepalive` and outlives the page.
    const onPageHide = () => {
      if (pending.current === null) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const quantity = pending.current;
      pending.current = null;
      cartApi.updateItem({ productId, quantity }).catch(() => {});
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [productId]);

  return useCallback(
    (quantity) => {
      queryClient.setQueryData(cartKey, (cart) =>
        applyCartChange(cart, (items) =>
          items.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
        ),
      );
      pending.current = quantity;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, QUANTITY_DEBOUNCE_MS);
    },
    [queryClient, productId, flush],
  );
}
