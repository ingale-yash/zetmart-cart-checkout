import styles from './Skeleton.module.css';

/** @param {{ width?: string|number, height?: string|number, radius?: string, className?: string }} props */
export function Skeleton({ width = '100%', height = 16, radius, className = '' }) {
  return (
    <span
      className={`${styles.skeleton} ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}
