import { useState } from 'react';
import { BoxIcon } from './icons.jsx';
import styles from './ProductImage.module.css';

/**
 * Product image with lazy loading and a graceful placeholder if it fails.
 * @param {{ src?: string|null, alt: string, className?: string, eager?: boolean }} props
 */
export function ProductImage({ src, alt, className = '', eager = false }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`${styles.frame} ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className={styles.img}
        />
      ) : (
        <span className={styles.placeholder} role="img" aria-label={alt}>
          <BoxIcon size={36} />
        </span>
      )}
    </div>
  );
}
