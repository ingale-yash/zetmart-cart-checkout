import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MAX_QTY_PER_LINE } from '@zetmart/shared/constants';
import { useProduct } from '../../hooks/useProducts.js';
import { useCart } from '../../hooks/useCart.js';
import { Price } from '../../components/ui/Price.jsx';
import { ProductImage } from '../../components/ui/ProductImage.jsx';
import { QtyStepper } from '../../components/ui/QtyStepper.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatusView } from '../../components/ui/StatusView.jsx';
import { StockBadge } from '../../components/ui/StockBadge.jsx';
import {
  CheckIcon,
  ChevronRightIcon,
  ShieldIcon,
  StarIcon,
  TruckIcon,
} from '../../components/ui/icons.jsx';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { AddToCartButton } from './AddToCartButton.jsx';
import styles from './ProductDetailPage.module.css';

function DetailSkeleton() {
  return (
    <div className={styles.layout} aria-hidden="true">
      <Skeleton height={420} radius="16px" />
      <div>
        <Skeleton height={14} width="30%" />
        <Skeleton height={34} className={styles.gap} />
        <Skeleton height={34} width="40%" className={styles.gap} />
        <Skeleton height={120} className={styles.gap} />
      </div>
    </div>
  );
}

/** Purchase box: quantity picker limited by stock minus what is already in the cart. */
function BuyBox({ product }) {
  const { data: cart } = useCart();
  const inCart = cart?.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const maxAddable = Math.max(0, Math.min(product.stock, MAX_QTY_PER_LINE) - inCart);
  const [qty, setQty] = useState(1);
  const quantity = Math.min(qty, Math.max(1, maxAddable));

  return (
    <div className={`card ${styles.buyBox}`}>
      <Price pricePaise={product.pricePaise} mrpPaise={product.mrpPaise} size="lg" />
      <p className={styles.taxNote}>Per {product.unit} · excl. 18% GST, added at checkout</p>
      <StockBadge stock={product.stock} />

      {product.stock > 0 ? (
        <>
          <div className={styles.buyRow}>
            <QtyStepper
              value={quantity}
              max={Math.max(1, maxAddable)}
              onChange={setQty}
              label={product.name}
              disabled={maxAddable === 0}
            />
            {maxAddable > 0 ? (
              <AddToCartButton product={product} quantity={quantity} size="lg" block />
            ) : null}
          </div>
          {inCart > 0 ? (
            <p className={styles.inCart}>
              <CheckIcon size={16} /> {inCart} already in your cart
              {maxAddable === 0 ? ' (maximum available)' : ''} · <Link to="/cart">View cart</Link>
            </p>
          ) : null}
        </>
      ) : (
        <p className={styles.oos}>This item is currently out of stock. Please check back soon.</p>
      )}

      <ul className={styles.perks}>
        <li>
          <TruckIcon size={18} /> Free shipping on orders of ₹5,000+
        </li>
        <li>
          <ShieldIcon size={18} /> Pay on delivery · GST invoice provided
        </li>
      </ul>
    </div>
  );
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { data: product, isPending, isError, error, refetch } = useProduct(slug);
  useDocumentTitle(product?.name ?? 'Product');

  if (isPending) {
    return (
      <div className="container page">
        <DetailSkeleton />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container page">
        {error?.status === 404 ? (
          <StatusView
            title="Product not found"
            description="This product may have been discontinued or the link is incorrect."
            action={{ label: 'Browse products', to: '/products' }}
          />
        ) : (
          <StatusView
            tone="error"
            title="We couldn't load this product"
            description="Please check your connection and try again."
            action={{ label: 'Try again', onClick: () => refetch() }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="container page">
      <nav aria-label="Breadcrumb" className={styles.crumbs}>
        <ol>
          <li>
            <Link to="/products">Products</Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon size={14} />
          </li>
          <li>
            <Link to={`/products?category=${encodeURIComponent(product.category)}`}>
              {product.category}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon size={14} />
          </li>
          <li aria-current="page" className={styles.current}>
            {product.name}
          </li>
        </ol>
      </nav>

      <div className={styles.layout}>
        <div className={`card ${styles.gallery}`}>
          <ProductImage src={product.images[0]} alt={product.name} eager />
        </div>

        <div className={styles.info}>
          <p className={`${styles.brand} mono`}>
            {product.brand} · SKU {product.sku}
          </p>
          <h1 className={styles.title}>{product.name}</h1>
          <p className={styles.rating}>
            <StarIcon size={16} /> {product.rating.toFixed(1)}
            <span>({product.reviewCount.toLocaleString('en-IN')} ratings)</span>
          </p>

          <BuyBox product={product} />

          {product.highlights.length ? (
            <ul className={styles.highlights}>
              {product.highlights.map((h) => (
                <li key={h}>
                  <CheckIcon size={16} /> {h}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className={styles.details}>
        <section className="card">
          <h2>Description</h2>
          <p>{product.description}</p>
        </section>
        {product.specs.length ? (
          <section className="card">
            <h2>Specifications</h2>
            <table className={styles.specs}>
              <tbody>
                {product.specs.map((s) => (
                  <tr key={s.label}>
                    <th scope="row">{s.label}</th>
                    <td className="mono">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}
      </div>
    </div>
  );
}
