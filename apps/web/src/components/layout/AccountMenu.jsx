import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCurrentUser, useLogout } from '../../hooks/useAuth.js';
import { useToast } from '../ui/Toast.jsx';
import { LogOutIcon, ReceiptIcon, UserIcon } from '../ui/icons.jsx';
import { firstName } from '../../lib/names.js';
import styles from './AccountMenu.module.css';

/** Header account area: "Sign in" for guests, a small menu for signed-in users. */
export function AccountMenu() {
  const { user, isPending } = useCurrentUser();
  const location = useLocation();

  if (isPending) return <span className={styles.placeholder} aria-hidden="true" />;
  if (!user) {
    return (
      <Link
        to="/login"
        state={location.pathname === '/login' ? location.state : { from: location }}
        className={styles.trigger}
        data-testid="header-signin"
      >
        <UserIcon size={20} />
        <span className={styles.label}>Sign in</span>
      </Link>
    );
  }
  // Keyed by path so the menu closes whenever the page changes.
  return <SignedInMenu key={location.pathname} user={user} />;
}

function SignedInMenu({ user }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuId = useId();
  const navigate = useNavigate();
  const toast = useToast();
  const logout = useLogout();

  // Close on outside click and Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Leave account-only pages first; otherwise their sign-in guard would
  // redirect to the login page the moment the session is cleared.
  const signOut = () => {
    navigate('/products');
    logout
      .mutateAsync()
      .then(() => toast.info('You have signed out.'))
      .catch((error) => toast.error(error.message));
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        data-testid="account-menu"
      >
        <UserIcon size={20} />
        <span className={styles.label}>Hi, {firstName(user.name)}</span>
      </button>
      {open ? (
        <div id={menuId} className={styles.menu}>
          <p className={styles.who}>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </p>
          <Link to="/orders" className={styles.item}>
            <ReceiptIcon size={18} /> My orders
          </Link>
          <button
            type="button"
            className={styles.item}
            onClick={signOut}
            disabled={logout.isPending}
            data-testid="sign-out"
          >
            <LogOutIcon size={18} /> {logout.isPending ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
