import { Schema, model, type InferSchemaType } from 'mongoose';

export const MOLE_DISCLAIMER = 'Not a medical diagnosis — consult a dermatologist.';

const moleMetricsSchema = new Schema(
  {
    detected: { type: Boolean, required: true, default: true },
    areaPercent: { type: Number, required: true, default: 0 },
    equivalentDiameterPx: { type: Number, required: true, default: 0 },
    borderIrregularity: { type: Number, required: true, default: 0 },
    asymmetry: { type: Number, required: true, default: 0 },
    circularity: { type: Number, required: true, default: 1 },
    confidence: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const moleComparisonSchema = new Schema(
  {
    previousId: { type: Schema.Types.ObjectId, ref: 'MoleLog', default: null },
    areaChangePct: { type: Number, default: null },
    irregularityDelta: { type: Number, default: null },
    alertLevel: { type: String, enum: ['baseline', 'none', 'watch', 'alert'], required: true, default: 'baseline' },
    message: { type: String, required: true, default: '' },
  },
  { _id: false }
);

const moleLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bodyLocation: { type: String, required: true, trim: true, maxlength: 80 },
    imageUrl: { type: String, required: true },
    estimatedDiameterMm: { type: Number, min: 0, max: 100 },
    physicalAreaMm2: { type: Number, default: null },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    metrics: { type: moleMetricsSchema, required: true },
    comparison: { type: moleComparisonSchema, required: true },
    aiSummary: { type: String, default: '' },
    aiSource: { type: String, enum: ['gemini', 'heuristic'], default: 'heuristic' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

moleLogSchema.index({ userId: 1, bodyLocation: 1, createdAt: -1 });

export type MoleMetrics = InferSchemaType<typeof moleMetricsSchema>;
export type MoleComparison = InferSchemaType<typeof moleComparisonSchema>;
export const MoleLog = model('MoleLog', moleLogSchema);
