import { useEffect, useRef } from 'react';
import { useCart } from '../../hooks/useCart.js';
import { Button } from '../../components/ui/Button.jsx';
import { CloseIcon } from '../../components/ui/icons.jsx';
import { formatINR } from '../../lib/money.js';
import { useCartDrawer } from './CartDrawerContext.jsx';
import { CartLine } from './CartLine.jsx';
import { FreeShippingMeter } from './OrderSummary.jsx';
import styles from './CartDrawer.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Slide-over mini cart (modal dialog with focus trap, Esc to close). */
export function CartDrawer() {
  const { isOpen, close } = useCartDrawer();
  const { data: cart } = useCart();
  const panelRef = useRef(null);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    returnFocusRef.current = document.activeElement;
    const panel = panelRef.current;
    panel?.querySelector('[data-autofocus]')?.focus();
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab' && panel) {
        const nodes = [...panel.querySelectorAll(FOCUSABLE)];
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      returnFocusRef.current?.focus?.();
    };
  }, [isOpen, close]);

  if (!isOpen) return null;
  const items = cart?.items ?? [];

  return (
    <div className={styles.root}>
      <div className={styles.backdrop} onClick={close} aria-hidden="true" />
      <aside
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        data-testid="cart-drawer"
      >
        <header className={styles.head}>
          <h2 id="cart-drawer-title">
            Your cart{' '}
            <span className={styles.count}>
              ({cart?.totals.itemCount ?? 0} item{cart?.totals.itemCount === 1 ? '' : 's'})
            </span>
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={close}
            aria-label="Close cart"
            data-autofocus
          >
            <CloseIcon />
          </button>
        </header>

        {items.length === 0 ? (
          <div className={styles.empty}>
            <p>Your cart is empty.</p>
            <Button variant="ghost" onClick={close}>
              Continue shopping
            </Button>
          </div>
        ) : (
          <>
            <ul className={styles.list}>
              {items.map((item) => (
                <CartLine key={item.productId} item={item} compact />
              ))}
            </ul>
            <footer className={styles.foot}>
              <FreeShippingMeter totals={cart.totals} />
              <div className={styles.subtotal}>
                <span>Subtotal</span>
                <strong data-testid="drawer-subtotal">{formatINR(cart.totals.subtotal)}</strong>
              </div>
              <p className={styles.hint}>GST and shipping are shown in the cart and at checkout.</p>
              <div className={styles.actions}>
                <Button variant="ghost" to="/cart" block>
                  View cart
                </Button>
                <Button to="/checkout" block>
                  Checkout
                </Button>
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
