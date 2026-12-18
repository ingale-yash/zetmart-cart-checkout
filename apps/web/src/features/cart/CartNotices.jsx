import { InfoIcon } from '../../components/ui/icons.jsx';
import styles from './CartNotices.module.css';

/** Server-side reconciliation messages (item removed, quantity reduced, …). */
export function CartNotices({ notices }) {
  if (!notices?.length) return null;
  return (
    <ul className={styles.notices} role="status">
      {notices.map((n, i) => (
        <li key={`${n.type}-${n.productId ?? i}`}>
          <InfoIcon size={16} /> {n.message}
        </li>
      ))}
    </ul>
  );
}
