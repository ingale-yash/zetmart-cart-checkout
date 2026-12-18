import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = Object.freeze([
  'Power Tools',
  'Hand Tools',
  'Fasteners',
  'Electronics & Components',
  'Safety Gear',
]);

const specSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    brand: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: PRODUCT_CATEGORIES },
    description: { type: String, required: true, maxlength: 2000 },
    highlights: { type: [String], default: [] },
    pricePaise: { type: Number, required: true, min: 0, validate: Number.isInteger },
    mrpPaise: { type: Number, required: true, min: 0, validate: Number.isInteger },
    stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
    unit: { type: String, required: true, default: 'pc' },
    specs: { type: [specSchema], default: [] },
    images: { type: [String], default: [] },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ category: 1, pricePaise: 1 });
productSchema.index({ pricePaise: 1 });
productSchema.index({ createdAt: -1 });

export const Product = mongoose.models.Product ?? mongoose.model('Product', productSchema);
