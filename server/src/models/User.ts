import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

export const SKIN_TYPES = ['oily', 'dry', 'combination', 'normal', 'sensitive'] as const;
export type SkinType = (typeof SKIN_TYPES)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    age: { type: Number, min: 13, max: 100 },
    skinType: { type: String, enum: SKIN_TYPES },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;

export const User = model('User', userSchema);

export function publicUser(user: UserDoc | (UserAttrs & { _id: unknown })) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    city: user.city ?? '',
    age: user.age ?? null,
    skinType: user.skinType ?? null,
    createdAt: (user as UserDoc).createdAt,
  };
}
