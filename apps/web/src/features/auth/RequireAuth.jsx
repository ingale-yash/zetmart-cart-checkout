import { Navigate, useLocation } from 'react-router-dom';
import { useCurrentUser } from '../../hooks/useAuth.js';
import { PageLoader } from '../../components/layout/PageLoader.jsx';

/** Route guard: guests are sent to sign in, then brought back here. */
export function RequireAuth({ children }) {
  const { user, isPending } = useCurrentUser();
  const location = useLocation();

  if (isPending) return <PageLoader />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}

/** Where to go after signing in: back to the guarded page, or the catalogue. */
export const redirectTarget = (location) => {
  const from = location.state?.from;
  return from ? `${from.pathname}${from.search ?? ''}` : '/products';
};
