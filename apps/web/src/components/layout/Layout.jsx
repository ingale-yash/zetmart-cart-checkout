import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header.jsx';
import { Footer } from './Footer.jsx';
import { CartDrawer } from '../../features/cart/CartDrawer.jsx';
import { useCartDrawer } from '../../features/cart/CartDrawerContext.jsx';
import { ErrorBoundary } from '../ui/ErrorBoundary.jsx';
import { PageLoader } from './PageLoader.jsx';
import styles from './Layout.module.css';

export function Layout() {
  const { pathname } = useLocation();
  const { close } = useCartDrawer();

  // New page: close the drawer and start at the top.
  useEffect(() => {
    close();
    window.scrollTo({ top: 0 });
  }, [pathname, close]);

  return (
    <div className={styles.shell}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className={styles.main} tabIndex={-1}>
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
