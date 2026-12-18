import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/endpoints.js';
import { cartKey } from './useCart.js';

export const authKey = ['auth', 'me'];

/** The signed-in user (`null` for guests). */
export function useCurrentUser() {
  const query = useQuery({
    queryKey: authKey,
    queryFn: ({ signal }) => authApi.me(signal),
    staleTime: 5 * 60_000,
    select: (data) => data?.user ?? null,
  });
  return { ...query, user: query.data ?? null };
}

/**
 * Sign-in / sign-up share the same follow-up: remember the user and reload the
 * cart, because the server merged the guest cart into the account cart.
 * @param {(body: any) => Promise<{ user: any }>} request
 */
function useSessionMutation(request) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (data) => {
      queryClient.setQueryData(authKey, data);
      queryClient.invalidateQueries({ queryKey: cartKey });
    },
  });
}

export const useLogin = () => useSessionMutation(authApi.login);
export const useRegister = () => useSessionMutation(authApi.register);

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.setQueryData(authKey, { user: null });
      // Drop everything that belonged to the account.
      queryClient.removeQueries({ queryKey: ['order'] });
      queryClient.removeQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: cartKey });
    },
  });
}
