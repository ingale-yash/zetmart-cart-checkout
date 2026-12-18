import { useCart } from '../../hooks/useCart.js';
import { Button } from '../../components/ui/Button.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatusView } from '../../components/ui/StatusView.jsx';
import { ShieldIcon } from '../../components/ui/icons.jsx';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { CartLine } from './CartLine.jsx';
import { CartNotices } from './CartNotices.jsx';
import { FreeShippingMeter, OrderSummary } from './OrderSummary.jsx';
import styles from './CartPage.module.css';

export default function CartPage() {
  useDocumentTitle('Your cart');
  const { data: cart, isPending, isError, refetch } = useCart();

  if (isPending) {
    return (
      <div className="container page">
        <Skeleton height={36} width={220} />
        <div className={styles.layout} style={{ marginTop: 24 }}>
          <Skeleton height={320} radius="10px" />
          <Skeleton height={260} radius="10px" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container page">
        <StatusView
          tone="error"
          title="We couldn't load your cart"
          description="Please check your connection and try again."
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  return (
    <div className="container page">
      <h1 className="page-title">Your cart</h1>
      <CartNotices notices={cart.notices} />

      {cart.items.length === 0 ? (
        <div style={{ marginTop: 24 }}>
          <StatusView
            title="Your cart is empty"
            description="Browse power tools, fasteners, electronics and safety gear to get started."
            action={{ label: 'Browse products', to: '/products' }}
          />
        </div>
      ) : (
        <div className={styles.layout}>
          <section className={`card ${styles.items}`} aria-label="Cart items">
            <ul>
              {cart.items.map((item) => (
                <CartLine key={item.productId} item={item} />
              ))}
            </ul>
          </section>

          <aside className={styles.side}>
            <OrderSummary totals={cart.totals}>
              <FreeShippingMeter totals={cart.totals} />
              <Button to="/checkout" size="lg" block data-testid="proceed-to-checkout">
                Proceed to checkout
              </Button>
              <Button to="/products" variant="ghost" block>
                Continue shopping
              </Button>
              <p className={styles.assure}>
                <ShieldIcon size={16} /> Prices include live stock checks. No payment needed: pay on
                delivery.
              </p>
            </OrderSummary>
          </aside>
        </div>
      )}
    </div>
  );
}
