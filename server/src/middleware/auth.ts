import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, type SkinType } from '../models/User.js';
import { ApiError } from '../utils/http.js';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  city: string;
  age?: number;
  skinType?: SkinType;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export type JwtPayload = { sub: string; role: 'user' | 'admin' };

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions);
}

async function attachUserFromToken(req: Request, strict: boolean): Promise<void> {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    if (strict) throw new ApiError(401, 'Please sign in to continue');
    return;
  }
  const token = header.slice(7).trim();
  let decoded: jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
  } catch {
    if (strict) throw new ApiError(401, 'Session expired or invalid. Please sign in again');
    return;
  }
  const user = await User.findById(decoded.sub);
  if (!user) {
    if (strict) throw new ApiError(401, 'Account no longer exists');
    return;
  }
  req.user = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role as 'user' | 'admin',
    city: user.city ?? '',
    age: user.age ?? undefined,
    skinType: (user.skinType as SkinType | undefined) ?? undefined,
  };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    await attachUserFromToken(req, true);
    next();
  } catch (err) {
    next(err);
  }
}

/** Attaches req.user when a valid token is present, but never rejects the request. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    await attachUserFromToken(req, false);
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) return next(new ApiError(401, 'Please sign in to continue'));
  if (req.user.role !== 'admin') return next(new ApiError(403, 'Admin access required'));
  next();
}
