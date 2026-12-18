import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import styles from './Button.module.css';
import { Spinner } from './Spinner.jsx';

/**
 * Button / link-button with variants. Renders a router <Link> when `to` is set.
 * @param {{ variant?: 'primary'|'secondary'|'ghost'|'danger', size?: 'sm'|'md'|'lg',
 *   loading?: boolean, block?: boolean, to?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>} props
 */
export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    block = false,
    to,
    className = '',
    children,
    disabled,
    ...rest
  },
  ref,
) {
  const cls = [styles.btn, styles[variant], styles[size], block ? styles.block : '', className]
    .filter(Boolean)
    .join(' ');

  if (to) {
    return (
      <Link ref={ref} to={to} className={cls} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <button
      ref={ref}
      type="button"
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
});
