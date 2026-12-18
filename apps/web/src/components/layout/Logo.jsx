import styles from './Logo.module.css';

export function Logo() {
  return (
    <span className={styles.logo}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
        <rect width="34" height="34" rx="8" fill="#f76707" />
        <path
          d="M9 10h16l-12 14h12"
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="9" r="2.2" fill="#0f1c2e" />
      </svg>
      <span className={styles.text}>
        <span className={styles.name}>ZetMart</span>
        <span className={styles.tag}>Industrial Supply</span>
      </span>
    </span>
  );
}
