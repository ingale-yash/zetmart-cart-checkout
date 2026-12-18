import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from './components/ui/Toast.jsx';
import { CartDrawerProvider } from './features/cart/CartDrawerContext.jsx';

/** Create the TanStack Query client with app-wide defaults. */
export function createQueryClient() {
  return new QueryClient({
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
