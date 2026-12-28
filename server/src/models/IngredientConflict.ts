import { Schema, model, type InferSchemaType } from 'mongoose';

const ingredientConflictSchema = new Schema(
  {
    ingredientA: { type: String, required: true, trim: true },
    ingredientB: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['high', 'medium'], required: true },
    reason: { type: String, required: true },
    recommendation: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export type IngredientConflictAttrs = InferSchemaType<typeof ingredientConflictSchema>;
export const IngredientConflict = model('IngredientConflict', ingredientConflictSchema);
