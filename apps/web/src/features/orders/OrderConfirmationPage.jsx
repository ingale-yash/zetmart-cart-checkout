import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useOrder } from '../../hooks/useOrders.js';
import { Button } from '../../components/ui/Button.jsx';
import { ProductImage } from '../../components/ui/ProductImage.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatusView } from '../../components/ui/StatusView.jsx';
import { CheckIcon, CopyIcon, PrinterIcon, ShieldIcon } from '../../components/ui/icons.jsx';
import { formatINR } from '../../lib/money.js';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { OrderSummary } from '../cart/OrderSummary.jsx';
import styles from './OrderConfirmationPage.module.css';

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeStyle: 'short' });

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable (insecure context); the number is still selectable */
    }
  };
  return (
    <button
      type="button"
      className={`${styles.copy} no-print`}
      onClick={copy}
      aria-label="Copy order number"
    >
      {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const { state } = useLocation();
  const justPlaced = Boolean(state?.justPlaced);
  const { data: order, isPending, isError, error, refetch } = useOrder(orderNumber);
  useDocumentTitle(order ? `Order ${order.orderNumber}` : 'Order');

  if (isPending) {
    return (
      <div className="container page">
        <Skeleton height={140} radius="16px" />
        <Skeleton height={320} radius="10px" className={styles.gap} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container page">
        {error?.status === 404 || error?.status === 400 ? (
          <StatusView
            title="Order not found"
            description="We couldn't find this order. Orders can only be viewed from the browser that placed them."
            action={{ label: 'Browse products', to: '/products' }}
          />
        ) : (
          <StatusView
            tone="error"
            title="We couldn't load this order"
            action={{ label: 'Try again', onClick: () => refetch() }}
          />
        )}
      </div>
    );
  }

  const { customer, shippingAddress: addr } = order;

  return (
    <div className="container page">
      <section className={styles.banner} data-testid="order-confirmation">
        <span className={styles.tick}>
          <CheckIcon size={28} />
        </span>
        <div>
          <h1 className={styles.title}>
            {justPlaced ? 'Thank you, your order is placed!' : 'Order summary'}
          </h1>
          <p className={styles.sub}>
            {justPlaced
              ? `We've received your order and will send updates to ${customer.email}.`
              : `Placed on ${dateFormat.format(new Date(order.placedAt))}`}
          </p>
          <p className={styles.number}>
            Order number{' '}
            <strong className="mono" data-testid="order-number">
              {order.orderNumber}
            </strong>
            <CopyButton text={order.orderNumber} />
          </p>
        </div>
      </section>

      <div className={styles.layout}>
        <div className={styles.main}>
          <section className={`card ${styles.panel}`} aria-labelledby="items-title">
            <h2 id="items-title">Items ({order.totals.itemCount})</h2>
            <ul className={styles.items}>
              {order.items.map((i) => (
                <li key={i.productId} data-testid="order-item">
                  <ProductImage src={i.image} alt="" className={styles.thumb} />
                  <div className={styles.itemInfo}>
                    <p className={styles.itemName}>{i.name}</p>
                    <p className={`${styles.itemMeta} mono`}>
                      {i.sku} · {i.quantity} × {formatINR(i.unitPricePaise)}
                    </p>
                  </div>
                  <p className={styles.itemTotal}>{formatINR(i.lineTotalPaise)}</p>
                </li>
              ))}
            </ul>
          </section>

          <div className={styles.twoCol}>
            <section className={`card ${styles.panel}`} aria-labelledby="ship-title">
              <h2 id="ship-title">Shipping to</h2>
              <address className={styles.address}>
                <strong>{customer.fullName}</strong>
                <br />
                {addr.line1}
                {addr.line2 ? (
                  <>
                    <br />
                    {addr.line2}
                  </>
                ) : null}
                <br />
                {addr.city}, {addr.state} {addr.pincode}
                <br />
                <span className="mono">+91 {customer.phone}</span>
                <br />
                {customer.email}
              </address>
              {order.notes ? <p className={styles.notes}>Note: {order.notes}</p> : null}
            </section>
            <section className={`card ${styles.panel}`} aria-labelledby="pay-title">
              <h2 id="pay-title">Payment</h2>
              <p className={styles.pay}>
                <ShieldIcon size={18} /> Pay on delivery
              </p>
              <p className={styles.muted}>Status: {order.status.toLowerCase()}</p>
            </section>
          </div>
        </div>

        <aside className={styles.side}>
          <OrderSummary totals={order.totals} title="Payment summary">
            <div className={`${styles.actions} no-print`}>
              <Button variant="ghost" onClick={() => window.print()} block>
                <PrinterIcon size={18} /> Print
              </Button>
              <Button to="/products" block>
                Continue shopping
              </Button>
            </div>
            <Link to="/orders" className={`${styles.allOrders} no-print`}>
              View all your orders
            </Link>
          </OrderSummary>
        </aside>
      </div>
    </div>
  );
}
