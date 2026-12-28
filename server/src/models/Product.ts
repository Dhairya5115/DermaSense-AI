import { Schema, model, type InferSchemaType } from 'mongoose';
import { SKIN_TYPES } from './User.js';

export const PRODUCT_CATEGORIES = [
  'Cleanser',
  'Serum',
  'Moisturizer',
  'Sunscreen',
  'Treatment',
  'Hair & Beard',
] as const;

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    brand: { type: String, required: true, trim: true },
    priceINR: { type: Number, required: true, min: 0 },
    category: { type: String, enum: PRODUCT_CATEGORIES, required: true, index: true },
    targetSkinTypes: { type: [String], enum: SKIN_TYPES, required: true, default: [] },
    keyIngredients: { type: [String], required: true, default: [] },
    whyItWorks: { type: String, required: true },
    concerns: { type: [String], required: true, default: [] },
    imageUrl: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export type ProductAttrs = InferSchemaType<typeof productSchema>;
export const Product = model('Product', productSchema);
