import { Link } from 'react-router-dom';
import { useCartQuantity, useRemoveFromCart } from '../../hooks/useCart.js';
import { QtyStepper } from '../../components/ui/QtyStepper.jsx';
import { ProductImage } from '../../components/ui/ProductImage.jsx';
import { TrashIcon } from '../../components/ui/icons.jsx';
import { formatINR } from '../../lib/money.js';
import styles from './CartLine.module.css';

/**
 * One cart line with quantity stepper and remove (with undo).
 * @param {{ item: any, compact?: boolean }} props
 */
export function CartLine({ item, compact = false }) {
  const setQuantity = useCartQuantity(item.productId);
  const remove = useRemoveFromCart();

  const onRemove = () =>
    remove.mutate({ productId: item.productId, quantity: item.quantity, name: item.name });

  return (
    <li className={`${styles.line} ${compact ? styles.compact : ''}`} data-testid="cart-line">
      <Link to={`/products/${item.slug}`} className={styles.thumb} tabIndex={-1} aria-hidden="true">
        <ProductImage src={item.image} alt="" />
      </Link>
      <div className={styles.info}>
        <Link to={`/products/${item.slug}`} className={styles.name}>
          {item.name}
        </Link>
        <p className={`${styles.meta} mono`}>
          {item.sku} · {formatINR(item.unitPricePaise, { compact: true })} / {item.unit}
        </p>
        <div className={styles.controls}>
          <QtyStepper
            value={item.quantity}
            max={item.maxQuantity}
            onChange={setQuantity}
            label={item.name}
            size="sm"
          />
          <button
            type="button"
            className={styles.remove}
            onClick={onRemove}
            aria-label={`Remove ${item.name} from cart`}
          >
            <TrashIcon size={16} />
            {compact ? null : <span>Remove</span>}
          </button>
        </div>
        {item.quantity >= item.maxQuantity ? (
          <p className={styles.limit}>Maximum available quantity reached</p>
        ) : null}
      </div>
      <p className={styles.total} data-testid="line-total">
        {formatINR(item.lineTotalPaise)}
      </p>
    </li>
  );
}
