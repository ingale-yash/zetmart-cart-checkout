import { Link } from 'react-router-dom';
import { Price } from '../../components/ui/Price.jsx';
import { ProductImage } from '../../components/ui/ProductImage.jsx';
import { StockBadge } from '../../components/ui/StockBadge.jsx';
import { StarIcon } from '../../components/ui/icons.jsx';
import { AddToCartButton } from './AddToCartButton.jsx';
import styles from './ProductCard.module.css';

/** @param {{ product: any }} props */
export function ProductCard({ product }) {
  return (
    <article className={`card ${styles.card}`} data-testid="product-card">
      <Link
        to={`/products/${product.slug}`}
        className={styles.media}
        tabIndex={-1}
        aria-hidden="true"
      >
        <ProductImage src={product.images[0]} alt="" />
        {product.discountPercent > 0 ? (
          <span className={styles.ribbon}>-{product.discountPercent}%</span>
        ) : null}
      </Link>
      <div className={styles.body}>
        <p className={`${styles.brand} mono`}>
          {product.brand} · {product.sku}
        </p>
        <h3 className={styles.name}>
          <Link to={`/products/${product.slug}`} className={styles.link}>
            {product.name}
          </Link>
        </h3>
        <p className={styles.rating}>
          <StarIcon size={14} />
          <span>{product.rating.toFixed(1)}</span>
          <span className={styles.reviews}>({product.reviewCount.toLocaleString('en-IN')})</span>
        </p>
        <div className={styles.priceRow}>
          <Price pricePaise={product.pricePaise} mrpPaise={product.mrpPaise} size="sm" />
          <span className={styles.unit}>/ {product.unit}</span>
        </div>
        <div className={styles.footer}>
          <StockBadge stock={product.stock} />
          <AddToCartButton product={product} size="sm" />
        </div>
      </div>
    </article>
  );
}
