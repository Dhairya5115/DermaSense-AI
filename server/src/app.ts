import express from 'express';
import cors from 'cors';
import type { CorsOptions } from 'cors';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { adminRouter } from './routes/admin.js';
import { assistantRouter } from './routes/assistant.js';
import { authRouter } from './routes/auth.js';
import { logsRouter } from './routes/logs.js';
import { molesRouter } from './routes/moles.js';
import { productsRouter } from './routes/products.js';
import { questionsRouter } from './routes/questions.js';
import { routineRouter } from './routes/routine.js';
import { scansRouter } from './routes/scans.js';
import { UPLOAD_DIR } from './services/storage.js';

/**
 * Builds the production CORS allowlist from CLIENT_URL.
 * Accepts a comma-separated list of origins and `*` wildcards inside a hostname,
 * e.g. `https://dermasense.vercel.app,https://*.vercel.app`.
 */
function buildAllowedOrigins(raw: string): (string | RegExp)[] {
  return raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean)
    .map((entry) => {
      if (!entry.includes('*')) return entry.toLowerCase();
      const escaped = entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^.]+');
      return new RegExp(`^${escaped}$`, 'i');
    });
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Render (and most hosts) terminate TLS at a reverse proxy.
  app.set('trust proxy', 1);

  let corsOrigin: CorsOptions['origin'];
  if (env.NODE_ENV === 'production') {
    const allowedOrigins = buildAllowedOrigins(env.CLIENT_URL);
    corsOrigin = (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '').toLowerCase();
      const allowed = allowedOrigins.some((rule) =>
        typeof rule === 'string' ? rule === normalized : rule.test(normalized)
      );
      if (!allowed) console.warn(`CORS blocked origin: ${origin}`);
      callback(null, allowed);
    };
  } else {
    corsOrigin = true;
  }

  app.use(cors({ origin: corsOrigin, maxAge: 86400 }));
  app.use(express.json({ limit: '15mb' }));

  // Tiny request logger
  app.use((req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      if (req.path === '/api/health') return;
      console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - started}ms)`);
    });
    next();
  });

  // Locally stored uploads (used when Cloudinary is not configured)
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: true }));

  // Friendly root so visiting the Render URL directly shows service info instead of a 404
  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'dermasense-server', health: '/api/health' });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'dermasense-server',
      db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      aiMode: env.geminiEnabled ? 'gemini' : 'heuristic-fallback',
      model: env.geminiEnabled ? env.GEMINI_MODEL : null,
      storage: env.cloudinaryEnabled ? 'cloudinary' : 'local',
      time: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/scans', scansRouter);
  app.use('/api/routine', routineRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/logs', logsRouter);
  app.use('/api/questions', questionsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/moles', molesRouter);
  app.use('/api/assistant', assistantRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
