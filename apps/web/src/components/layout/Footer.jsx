import { ShieldIcon, TruckIcon } from '../ui/icons.jsx';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={`${styles.footer} no-print`}>
      <div className={`container ${styles.inner}`}>
        <ul className={styles.perks}>
          <li>
            <TruckIcon size={18} /> Free shipping on orders of ₹5,000 or more
          </li>
          <li>
            <ShieldIcon size={18} /> GST invoice with every order · Pay on delivery
          </li>
        </ul>
        <p className={styles.note}>
          ZetMart Industrial Supply is a demo storefront built for the Zetwerk engineering
          assignment. Brands and products are fictional; no payment is collected.
        </p>
      </div>
    </footer>
  );
}
