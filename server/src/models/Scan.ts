import { Schema, model, type InferSchemaType } from 'mongoose';

export const UNDERTONES = ['warm', 'cool', 'neutral', 'olive'] as const;
export type Undertone = (typeof UNDERTONES)[number];

const zoneSchema = new Schema(
  {
    oiliness: { type: Number, required: true, min: 0, max: 100 },
    dryness: { type: Number, required: true, min: 0, max: 100 },
    acneScore: { type: Number, required: true, min: 0, max: 100 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

export const hairBeardSchema = new Schema(
  {
    hairType: { type: String, required: true, default: 'Not assessed' },
    dandruffRisk: { type: Number, required: true, min: 0, max: 100 },
    beardPatchiness: { type: Number, required: true, min: 0, max: 100 },
    tips: { type: [String], required: true, default: [] },
  },
  { _id: false }
);

export const skinToneSchema = new Schema(
  {
    hex: { type: String, required: true, default: '#C68B6B' },
    undertone: { type: String, enum: UNDERTONES, required: true, default: 'neutral' },
    shadeCategory: { type: String, required: true, default: 'Medium' },
  },
  { _id: false }
);

export const timelineStepSchema = new Schema(
  {
    week: { type: Number, required: true, min: 1, max: 12 },
    title: { type: String, required: true },
    expectation: { type: String, required: true },
    tip: { type: String, default: '' },
  },
  { _id: false }
);

const scanSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    imageUrl: { type: String, required: true },
    zones: {
      forehead: { type: zoneSchema, required: true },
      nose: { type: zoneSchema, required: true },
      cheeks: { type: zoneSchema, required: true },
      chin: { type: zoneSchema, required: true },
    },
    hairBeard: { type: hairBeardSchema, required: true },
    skinTone: { type: skinToneSchema, required: true },
    summary: { type: String, default: '' },
    topConcerns: { type: [String], required: true, default: [] },
    recommendations: { type: [String], required: true, default: [] },
    overallScore: { type: Number, required: true, min: 0, max: 100, default: 60 },
    progressSummary: { type: String, default: '' },
    progressTimeline: { type: [timelineStepSchema], required: true, default: [] },
    aiSource: { type: String, enum: ['gemini', 'heuristic'], required: true, default: 'heuristic' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export type ZoneScores = InferSchemaType<typeof zoneSchema>;
export type HairBeard = InferSchemaType<typeof hairBeardSchema>;
export type SkinToneInfo = InferSchemaType<typeof skinToneSchema>;
export type TimelineStep = InferSchemaType<typeof timelineStepSchema>;
export type ScanAttrs = InferSchemaType<typeof scanSchema>;

export const Scan = model('Scan', scanSchema);
