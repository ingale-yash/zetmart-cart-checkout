import { formatINR } from '../../lib/money.js';
import styles from './Price.module.css';

/**
 * Price with optional MRP strike-through and discount badge.
 * @param {{ pricePaise: number, mrpPaise?: number, size?: 'sm'|'md'|'lg' }} props
 */
export function Price({ pricePaise, mrpPaise, size = 'md' }) {
  const hasDiscount = mrpPaise && mrpPaise > pricePaise;
  const discount = hasDiscount ? Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100) : 0;
  return (
    <div className={`${styles.price} ${styles[size]}`}>
      <span className={styles.current}>{formatINR(pricePaise, { compact: true })}</span>
      {hasDiscount ? (
        <>
          <span className={styles.mrp}>
            <span className="visually-hidden">MRP </span>
            <s>{formatINR(mrpPaise, { compact: true })}</s>
          </span>
          <span className={styles.off}>{discount}% off</span>
        </>
      ) : null}
    </div>
  );
}
