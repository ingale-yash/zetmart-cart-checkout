import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { INDIAN_STATES, placeOrderSchema } from '@zetmart/shared';
import { cartKey, useCart } from '../../hooks/useCart.js';
import { usePlaceOrder } from '../../hooks/useOrders.js';
import { useCurrentUser } from '../../hooks/useAuth.js';
import { Button } from '../../components/ui/Button.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatusView } from '../../components/ui/StatusView.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { AlertIcon, ShieldIcon } from '../../components/ui/icons.jsx';
import { ProductImage } from '../../components/ui/ProductImage.jsx';
import { createIdempotencyKey } from '../../lib/idempotency.js';
import { emptyCart } from '../../lib/cartMath.js';
import { formatINR } from '../../lib/money.js';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { CartNotices } from '../cart/CartNotices.jsx';
import { OrderSummary } from '../cart/OrderSummary.jsx';
import { Field } from './Field.jsx';
import styles from './CheckoutPage.module.css';

/** Blank form, with contact details prefilled from the signed-in account. */
const defaultValuesFor = (user) => ({
  customer: { fullName: user?.name ?? '', email: user?.email ?? '', phone: '' },
  shippingAddress: { line1: '', line2: '', city: '', state: '', pincode: '' },
  notes: '',
});

/** Read a nested react-hook-form error message by dotted path. */
const errorAt = (errors, path) =>
  path.split('.').reduce((node, key) => node?.[key], errors)?.message;

/** Turn an API error into a user-facing explanation. */
function describeOrderError(error) {
  switch (error.code) {
    case 'INSUFFICIENT_STOCK': {
      const items = error.details?.items ?? [];
      const list = items
        .map((i) =>
          i.available > 0 ? `${i.name} (only ${i.available} left)` : `${i.name} (out of stock)`,
        )
        .join(', ');
      return `Some items no longer have enough stock: ${list}. Please update your cart.`;
    }
    case 'PRICE_CHANGED':
      return 'Prices changed while you were checking out. We have refreshed your order summary, so please review it and place the order again.';
    default:
      return error.message;
  }
}

function CheckoutForm({ cart, placeOrder }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useCurrentUser();
  const idempotencyKey = useRef(createIdempotencyKey());
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(placeOrderSchema),
    mode: 'onTouched',
    defaultValues: defaultValuesFor(user),
  });

  const onSubmit = (values) => {
    setFormError(null);
    return placeOrder
      .mutateAsync({
        idempotencyKey: idempotencyKey.current,
        ...values,
        expectedGrandTotalPaise: cart.totals.grandTotal,
      })
      .then((order) => {
        navigate(`/orders/${order.orderNumber}`, { replace: true, state: { justPlaced: true } });
        queryClient.setQueryData(cartKey, emptyCart());
      })
      .catch((error) => {
        if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
          for (const d of error.details)
            if (d.field) setError(d.field, { type: 'server', message: d.message });
        }
        if (error.code === 'EMPTY_CART') {
          toast.error('Your cart is empty.');
          navigate('/cart', { replace: true });
          return;
        }
        const message = describeOrderError(error);
        setFormError(message);
        toast.error(message);
      });
  };

  const busy = isSubmitting || placeOrder.isPending;

  return (
    <div className={styles.layout}>
      <form
        id="checkout-form"
        className={styles.form}
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        aria-describedby={formError ? 'checkout-error' : undefined}
      >
        {formError ? (
          <div
            id="checkout-error"
            className={styles.formError}
            role="alert"
            data-testid="checkout-error"
          >
            <AlertIcon size={18} />
            <span>
              {formError} <Link to="/cart">Go to cart</Link>
            </span>
          </div>
        ) : null}

        <fieldset className={`card ${styles.section}`} disabled={busy}>
          <legend className={styles.legend}>
            <span className={styles.step}>1</span> Contact details
          </legend>
          <div className={styles.grid}>
            <Field
              label="Full name"
              autoComplete="name"
              registration={register('customer.fullName')}
              error={errorAt(errors, 'customer.fullName')}
              className={styles.full}
            />
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              registration={register('customer.email')}
              error={errorAt(errors, 'customer.email')}
              hint="Your order confirmation is sent here."
            />
            <Field
              label="Mobile number"
              type="tel"
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder="10-digit mobile"
              registration={register('customer.phone')}
              error={errorAt(errors, 'customer.phone')}
              hint="For delivery updates."
            />
          </div>
        </fieldset>

        <fieldset className={`card ${styles.section}`} disabled={busy}>
          <legend className={styles.legend}>
            <span className={styles.step}>2</span> Shipping address
          </legend>
          <div className={styles.grid}>
            <Field
              label="Address line 1"
              autoComplete="address-line1"
              placeholder="Building, street, area"
              registration={register('shippingAddress.line1')}
              error={errorAt(errors, 'shippingAddress.line1')}
              className={styles.full}
            />
            <Field
              label="Address line 2"
              optional
              autoComplete="address-line2"
              placeholder="Landmark, industrial estate, phase"
              registration={register('shippingAddress.line2')}
              error={errorAt(errors, 'shippingAddress.line2')}
              className={styles.full}
            />
            <Field
              label="City"
              autoComplete="address-level2"
              registration={register('shippingAddress.city')}
              error={errorAt(errors, 'shippingAddress.city')}
            />
            <Field
              label="PIN code"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              registration={register('shippingAddress.pincode')}
              error={errorAt(errors, 'shippingAddress.pincode')}
            />
            <Field
              as="select"
              label="State / UT"
              autoComplete="address-level1"
              registration={register('shippingAddress.state')}
              error={errorAt(errors, 'shippingAddress.state')}
              className={styles.full}
            >
              <option value="">Choose a state…</option>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Field>
            <Field
              as="textarea"
              label="Delivery notes"
              optional
              maxLength={300}
              placeholder="Gate number, receiving hours, PO reference…"
              registration={register('notes')}
              error={errorAt(errors, 'notes')}
              className={styles.full}
            />
          </div>
        </fieldset>

        <section className={`card ${styles.section}`} aria-labelledby="payment-title">
          <h2 id="payment-title" className={styles.legend}>
            <span className={styles.step}>3</span> Payment
          </h2>
          <div className={styles.payment}>
            <ShieldIcon size={20} />
            <div>
              <p className={styles.paymentTitle}>Pay on delivery</p>
              <p className={styles.paymentText}>
                No online payment is taken. You&apos;ll pay when your order arrives, and a GST
                invoice is included.
              </p>
            </div>
          </div>
        </section>
      </form>

      <aside className={styles.side}>
        <OrderSummary
          totals={cart.totals}
          title="Review your order"
          leading={
            <ul className={styles.items} aria-label="Items in your order">
              {cart.items.map((i) => (
                <li key={i.productId}>
                  <ProductImage src={i.image} alt="" className={styles.thumb} />
                  <span className={styles.itemName}>
                    {i.name}
                    <span className={styles.itemQty}>Qty {i.quantity}</span>
                  </span>
                  <span className={styles.itemTotal}>{formatINR(i.lineTotalPaise)}</span>
                </li>
              ))}
            </ul>
          }
        >
          <Button
            type="submit"
            form="checkout-form"
            size="lg"
            block
            loading={busy}
            data-testid="place-order"
          >
            {busy ? 'Placing order…' : `Place order · ${formatINR(cart.totals.grandTotal)}`}
          </Button>
          <Link to="/cart" className={styles.editCart}>
            Edit cart
          </Link>
        </OrderSummary>
      </aside>
    </div>
  );
}

export default function CheckoutPage() {
  useDocumentTitle('Checkout');
  const { data: cart, isPending, isError, refetch } = useCart();
  // Owned here (not by the form) so a just-placed order, whose cart is now
  // empty, is not mistaken for "nothing to check out" while navigating away.
  const placeOrder = usePlaceOrder();

  if (isPending) {
    return (
      <div className="container page">
        <Skeleton height={36} width={200} />
        <Skeleton height={420} radius="10px" className={styles.skeleton} />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="container page">
        <StatusView
          tone="error"
          title="We couldn't load your cart"
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      </div>
    );
  }
  if (cart.items.length === 0) {
    return placeOrder.isSuccess ? null : <Navigate to="/cart" replace />;
  }

  return (
    <div className="container page">
      <h1 className="page-title">Checkout</h1>
      <CartNotices notices={cart.notices} />
      <CheckoutForm cart={cart} placeOrder={placeOrder} />
    </div>
  );
}
