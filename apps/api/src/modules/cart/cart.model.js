import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

/**
 * A cart deliberately stores only product references and quantities, never
 * prices: totals are always recomputed from live product data so a stale or
 * tampered client can never influence what the customer is charged.
 */
const cartSchema = new mongoose.Schema(
  {
    cartId: { type: String, required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
    // TTL: abandoned carts are purged automatically by MongoDB.
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, versionKey: false },
);

export const Cart = mongoose.models.Cart ?? mongoose.model('Cart', cartSchema);
