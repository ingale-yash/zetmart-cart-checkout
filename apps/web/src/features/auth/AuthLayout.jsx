import { Link, useLocation } from 'react-router-dom';
import { AlertIcon, InfoIcon } from '../../components/ui/icons.jsx';
import styles from './AuthPage.module.css';

/**
 * Shared frame for the sign-in and sign-up pages.
 * @param {{ title: string, subtitle: string, formError?: string | null,
 *   switchPrompt: string, switchLabel: string, switchTo: string, children: React.ReactNode }} props
 */
export function AuthLayout({
  title,
  subtitle,
  formError,
  switchPrompt,
  switchLabel,
  switchTo,
  children,
}) {
  const location = useLocation();
  const fromCheckout = location.state?.from?.pathname === '/checkout';

  return (
    <div className={`container ${styles.wrap}`}>
      <section className={`card ${styles.card}`} aria-labelledby="auth-title">
        <h1 id="auth-title" className={styles.title}>
          {title}
        </h1>
        <p className={styles.subtitle}>{subtitle}</p>

        {fromCheckout ? (
          <p className={styles.notice} data-testid="checkout-signin-notice">
            <InfoIcon size={18} />
            <span>Sign in to place your order. Your cart is saved and moves to your account.</span>
          </p>
        ) : null}

        {formError ? (
          <p className={styles.formError} role="alert" data-testid="auth-error">
            <AlertIcon size={18} />
            <span>{formError}</span>
          </p>
        ) : null}

        {children}

        <p className={styles.switch}>
          {switchPrompt}{' '}
          {/* Keep the "come back to" target when switching between the two pages. */}
          <Link to={switchTo} state={location.state} replace>
            {switchLabel}
          </Link>
        </p>
      </section>
    </div>
  );
}

export { styles as authStyles };
