import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  PUBLIC_SERVER_URL: z.string().optional().default(''),
  // Render injects this automatically (https://<service>.onrender.com)
  RENDER_EXTERNAL_URL: z.string().optional().default(''),
  MONGO_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/dermasense'),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('7d'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration. Check server/.env against .env.example');
}

const trimTrailingSlash = (value: string) => value.trim().replace(/\/+$/, '');

export const env = {
  ...parsed.data,
  // Public base URL of this API (used for local /uploads image URLs).
  // Priority: PUBLIC_SERVER_URL > Render's auto-injected RENDER_EXTERNAL_URL > localhost.
  serverUrl:
    trimTrailingSlash(parsed.data.PUBLIC_SERVER_URL) ||
    trimTrailingSlash(parsed.data.RENDER_EXTERNAL_URL) ||
    `http://localhost:${parsed.data.PORT}`,
  geminiEnabled: parsed.data.GEMINI_API_KEY.trim().length > 0,
  cloudinaryEnabled:
    parsed.data.CLOUDINARY_CLOUD_NAME.trim().length > 0 &&
    parsed.data.CLOUDINARY_API_KEY.trim().length > 0 &&
    parsed.data.CLOUDINARY_API_SECRET.trim().length > 0,
};
