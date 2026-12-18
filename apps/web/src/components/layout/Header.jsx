import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCart } from '../../hooks/useCart.js';
import { useCartDrawer } from '../../features/cart/CartDrawerContext.jsx';
import { CartIcon, SearchIcon } from '../ui/icons.jsx';
import { Logo } from './Logo.jsx';
import { AccountMenu } from './AccountMenu.jsx';
import styles from './Header.module.css';

/** Search box; remounted (via key) whenever the URL search term changes. */
function SearchForm({ initialTerm }) {
  const navigate = useNavigate();
  const [term, setTerm] = useState(initialTerm);

  const onSubmit = (e) => {
    e.preventDefault();
    const q = term.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  return (
    <form className={styles.search} role="search" onSubmit={onSubmit}>
      <label htmlFor="site-search" className="visually-hidden">
        Search products
      </label>
      <SearchIcon size={18} className={styles.searchIcon} />
      <input
        id="site-search"
        type="search"
        placeholder="Search drills, fasteners, ESP32…"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        maxLength={80}
        autoComplete="off"
      />
    </form>
  );
}

export function Header() {
  const [params] = useSearchParams();
  const initialTerm = params.get('search') ?? '';
  const { data: cart } = useCart();
  const { open } = useCartDrawer();
  const count = cart?.totals.itemCount ?? 0;

  return (
    <header className={`${styles.header} no-print`}>
      <div className={`container ${styles.inner}`}>
        <Link to="/products" className={styles.brand} aria-label="ZetMart Industrial Supply, home">
          <Logo />
        </Link>

        <SearchForm key={initialTerm} initialTerm={initialTerm} />

        <div className={styles.actions}>
          <AccountMenu />
          <button
            type="button"
            className={styles.cartBtn}
            onClick={open}
            aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`}
            data-testid="header-cart-button"
          >
            <CartIcon size={22} />
            <span className={styles.cartLabel}>Cart</span>
            {count > 0 ? (
              <span className={styles.badge} data-testid="cart-count">
                {count > 99 ? '99+' : count}
              </span>
            ) : null}
          </button>
        </div>
      </div>
    </header>
  );
}
