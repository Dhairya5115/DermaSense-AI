import { Schema, model, type InferSchemaType } from 'mongoose';

const replySchema = new Schema(
  {
    alias: { type: String, required: true, trim: true, maxlength: 60 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const questionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    anonymousAlias: { type: String, required: true, trim: true, maxlength: 60 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    aiAnswer: { type: String, required: true },
    aiSource: { type: String, enum: ['gemini', 'heuristic'], default: 'heuristic' },
    communityReplies: { type: [replySchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

questionSchema.index({ createdAt: -1 });

export type QuestionAttrs = InferSchemaType<typeof questionSchema>;
export const Question = model('Question', questionSchema);
