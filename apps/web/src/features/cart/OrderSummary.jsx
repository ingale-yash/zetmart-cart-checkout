import { PRICING } from '@zetmart/shared/constants';
import { formatINR } from '../../lib/money.js';
import { TruckIcon } from '../../components/ui/icons.jsx';
import styles from './OrderSummary.module.css';

const GST_PERCENT = Math.round(PRICING.taxRate * 100);

/** Progress towards free shipping. */
export function FreeShippingMeter({ totals }) {
  if (totals.subtotal === 0) return null;
  const pct = Math.min(100, Math.round((totals.subtotal / totals.freeShippingThreshold) * 100));
  const unlocked = totals.amountToFreeShipping === 0;
  return (
    <div className={styles.meter} data-testid="free-shipping-meter">
      <p>
        <TruckIcon size={16} />{' '}
        {unlocked ? (
          <strong>You&apos;ve unlocked free shipping!</strong>
        ) : (
          <>
            Add <strong>{formatINR(totals.amountToFreeShipping)}</strong> more for free shipping
          </>
        )}
      </p>
      <div
        className={styles.track}
        role="progressbar"
        aria-label="Progress to free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <span className={styles.fill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/**
 * Price breakdown (subtotal, GST, shipping, grand total).
 * @param {{ totals: any, title?: string, leading?: React.ReactNode, children?: React.ReactNode }} props
 */
export function OrderSummary({ totals, title = 'Order summary', leading, children }) {
  return (
    <section className={`card ${styles.box}`} aria-labelledby="order-summary-title">
      <h2 id="order-summary-title" className={styles.title}>
        {title}
      </h2>
      {leading}
      <dl className={styles.rows} aria-live="polite">
        <div>
          <dt>
            Subtotal ({totals.itemCount} item{totals.itemCount === 1 ? '' : 's'})
          </dt>
          <dd data-testid="summary-subtotal">{formatINR(totals.subtotal)}</dd>
        </div>
        <div>
          <dt>GST ({GST_PERCENT}%)</dt>
          <dd data-testid="summary-tax">{formatINR(totals.tax)}</dd>
        </div>
        <div>
          <dt>Shipping</dt>
          <dd data-testid="summary-shipping">
            {totals.shipping === 0 ? (
              <span className={styles.free}>FREE</span>
            ) : (
              formatINR(totals.shipping)
            )}
          </dd>
        </div>
        <div className={styles.grand}>
          <dt>Total</dt>
          <dd data-testid="summary-total">{formatINR(totals.grandTotal)}</dd>
        </div>
      </dl>
      {children}
    </section>
  );
}
