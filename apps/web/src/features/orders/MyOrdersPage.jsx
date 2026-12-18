import { Link, useSearchParams } from 'react-router-dom';
import { useMyOrders } from '../../hooks/useOrders.js';
import { ProductImage } from '../../components/ui/ProductImage.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatusView } from '../../components/ui/StatusView.jsx';
import { formatINR } from '../../lib/money.js';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { Pagination } from '../products/Pagination.jsx';
import styles from './MyOrdersPage.module.css';

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });
const MAX_THUMBS = 4;

const titleCase = (s) => s.charAt(0) + s.slice(1).toLowerCase();

function OrderRow({ order }) {
  const extra = order.items.length - MAX_THUMBS;
  const units = order.totals.itemCount;
  return (
    <li className={`card ${styles.order} ${styles.orderCard}`} data-testid="order-row">
      <div>
        <div className={styles.head}>
          <Link to={`/orders/${order.orderNumber}`} className={styles.number}>
            {order.orderNumber}
          </Link>
          <span className={styles.status}>{titleCase(order.status)}</span>
        </div>
        <p className={styles.meta}>
          Placed {dateFormat.format(new Date(order.placedAt))} · {units} item
          {units === 1 ? '' : 's'}
        </p>
        <div className={styles.thumbs} aria-hidden="true">
          {order.items.slice(0, MAX_THUMBS).map((i) => (
            <ProductImage key={i.productId} src={i.image} alt="" className={styles.thumb} />
          ))}
          {extra > 0 ? <span className={styles.more}>+{extra}</span> : null}
        </div>
      </div>
      <p className={styles.total}>
        <span>Total</span>
        {formatINR(order.totals.grandTotal)}
      </p>
    </li>
  );
}

export default function MyOrdersPage() {
  useDocumentTitle('My orders');
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, isPending, isError, refetch } = useMyOrders(page);

  return (
    <div className="container page">
      <h1 className="page-title">My orders</h1>

      {isPending ? (
        <div className={styles.list}>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} height={130} radius="10px" />
          ))}
        </div>
      ) : isError ? (
        <StatusView
          tone="error"
          title="We couldn't load your orders"
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      ) : data.items.length === 0 ? (
        <StatusView
          title="No orders yet"
          description="When you place an order, it will show up here."
          action={{ label: 'Browse products', to: '/products' }}
        />
      ) : (
        <>
          <ul className={styles.list} aria-label="Your orders">
            {data.items.map((order) => (
              <OrderRow key={order.orderNumber} order={order} />
            ))}
          </ul>
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            onChange={(p) => setParams(p > 1 ? { page: String(p) } : {})}
          />
        </>
      )}
    </div>
  );
}
