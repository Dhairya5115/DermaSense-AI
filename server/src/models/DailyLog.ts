import { Schema, model, type InferSchemaType } from 'mongoose';

const dailyLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /** Normalised to UTC midnight so one log exists per user per calendar day. */
    date: { type: Date, required: true },
    waterLiters: { type: Number, required: true, min: 0, max: 10 },
    sleepHours: { type: Number, required: true, min: 0, max: 16 },
    junkFoodLevel: { type: Number, required: true, min: 1, max: 5 },
    stressLevel: { type: Number, required: true, min: 1, max: 5 },
    periodDay: { type: Boolean, default: false },
    newProductUsed: { type: String, trim: true, maxlength: 120, default: '' },
    breakoutSeverity: { type: Number, required: true, min: 1, max: 5 },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

dailyLogSchema.index({ userId: 1, date: -1 }, { unique: true });

export type DailyLogAttrs = InferSchemaType<typeof dailyLogSchema>;
export const DailyLog = model('DailyLog', dailyLogSchema);
