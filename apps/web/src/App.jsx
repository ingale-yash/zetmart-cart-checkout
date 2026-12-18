import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { authKey } from './hooks/useAuth.js';
import { ToastProvider } from './components/ui/Toast.jsx';
import { CartDrawerProvider } from './features/cart/CartDrawerContext.jsx';

/** Create the TanStack Query client with app-wide defaults. */
export function createQueryClient() {
  // A 401 anywhere means the session ended (expired or signed out elsewhere):
  // mark the user as signed out so guarded pages send them to sign in.
  const onError = (error) => {
    if (error?.status === 401) queryClient.setQueryData(authKey, { user: null });
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        // Don't hammer the API on client errors (4xx); retry transient failures.
        retry: (count, error) => !(error?.status >= 400 && error?.status < 500) && count < 2,
      },
      mutations: { retry: false },
    },
  });
  return queryClient;
}

/** App-wide providers (shared by the real app and the tests). */
export function AppProviders({ queryClient, children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <CartDrawerProvider>{children}</CartDrawerProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
