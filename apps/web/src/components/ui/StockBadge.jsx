import styles from './StockBadge.module.css';

export const LOW_STOCK_THRESHOLD = 5;

/** @param {{ stock: number }} props */
export function StockBadge({ stock }) {
  if (stock <= 0) return <span className={`${styles.badge} ${styles.out}`}>Out of stock</span>;
  if (stock <= LOW_STOCK_THRESHOLD)
    return <span className={`${styles.badge} ${styles.low}`}>Only {stock} left</span>;
  return <span className={`${styles.badge} ${styles.in}`}>In stock</span>;
}
