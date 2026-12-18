import mongoose from 'mongoose';
import { INDIAN_STATES, PAYMENT_METHOD } from '@zetmart/shared';

export const ORDER_STATUSES = Object.freeze([
  'PLACED',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

/** Immutable snapshot of a product at the moment the order was placed. */
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    slug: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, default: null },
    unit: { type: String, required: true },
    unitPricePaise: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotalPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    /** Account that placed the order; only it may view the order. */
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    /** Cart the order was created from (used to match idempotent retries). */
    sessionId: { type: String, required: true },
    items: {
      type: [orderItemSchema],
      validate: [(v) => v.length > 0, 'An order needs at least one item'],
    },
    customer: {
      fullName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
    },
    shippingAddress: {
      line1: { type: String, required: true },
      line2: { type: String },
      city: { type: String, required: true },
      state: { type: String, required: true, enum: INDIAN_STATES },
      pincode: { type: String, required: true },
    },
    notes: { type: String },
    totals: {
      itemCount: { type: Number, required: true },
      subtotal: { type: Number, required: true },
      tax: { type: Number, required: true },
      shipping: { type: Number, required: true },
      grandTotal: { type: Number, required: true },
    },
    taxRate: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    paymentMethod: { type: String, enum: [PAYMENT_METHOD], default: PAYMENT_METHOD },
    status: { type: String, enum: ORDER_STATUSES, default: 'PLACED' },
  },
  { timestamps: true, versionKey: false },
);

// "My orders": newest first per account.
orderSchema.index({ user: 1, createdAt: -1 });

export const Order = mongoose.models.Order ?? mongoose.model('Order', orderSchema);
