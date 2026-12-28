import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, SKIN_TYPES, publicUser } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { ApiError, parse } from '../utils/http.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.email('Please enter a valid email').transform((e) => e.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  city: z.string().trim().max(80).optional().default(''),
  age: z.coerce.number().int().min(13).max(100).optional(),
  skinType: z.enum(SKIN_TYPES).optional(),
});

const loginSchema = z.object({
  email: z.email('Please enter a valid email').transform((e) => e.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

const updateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    city: z.string().trim().max(80).optional(),
    age: z.coerce.number().int().min(13).max(100).nullable().optional(),
    skinType: z.enum(SKIN_TYPES).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' });

authRouter.post('/register', async (req, res) => {
  const body = parse(registerSchema, req.body);
  const existing = await User.findOne({ email: body.email });
  if (existing) throw new ApiError(409, 'An account with this email already exists. Try signing in instead.');

  const passwordHash = await bcrypt.hash(body.password, 10);
  const user = await User.create({
    name: body.name,
    email: body.email,
    passwordHash,
    role: 'user',
    city: body.city,
    age: body.age,
    skinType: body.skinType,
  });

  const token = signToken({ sub: String(user._id), role: user.role as 'user' | 'admin' });
  res.status(201).json({ token, user: publicUser(user) });
});

authRouter.post('/login', async (req, res) => {
  const body = parse(loginSchema, req.body);
  const user = await User.findOne({ email: body.email }).select('+passwordHash');
  if (!user) throw new ApiError(401, 'Incorrect email or password');
  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) throw new ApiError(401, 'Incorrect email or password');

  const token = signToken({ sub: String(user._id), role: user.role as 'user' | 'admin' });
  res.json({ token, user: publicUser(user) });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new ApiError(404, 'Account not found');
  res.json({ user: publicUser(user) });
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const body = parse(updateMeSchema, req.body);
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { $set: body },
    { new: true, runValidators: true }
  );
  if (!user) throw new ApiError(404, 'Account not found');
  res.json({ user: publicUser(user) });
});
