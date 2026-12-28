import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
import { MOLE_DISCLAIMER, MoleLog } from '../models/MoleLog.js';
import {
  MOLE_ANALYSIS_SYSTEM,
  buildMolePrompt,
  moleAiFallback,
  moleAiGeminiSchema,
  moleAiSchema,
} from '../prompts/moleAnalysis.js';
import { generateStructured } from '../services/gemini.js';
import { analyzeMolePixels, compareMoleMetrics } from '../services/moleImage.js';
import { storeImage } from '../services/storage.js';
import { ApiError, parse } from '../utils/http.js';

export const molesRouter = Router();
molesRouter.use(requireAuth);

const optionalNumber = (v: unknown) => (v === '' || v === undefined || v === null ? undefined : v);

const moleBodySchema = z.object({
  bodyLocation: z.string().trim().min(2, 'Please choose or enter a body location').max(80),
  notes: z.string().trim().max(500).optional().default(''),
  estimatedDiameterMm: z.preprocess(optionalNumber, z.coerce.number().min(0.5).max(60).optional()),
});

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** POST /api/moles — upload a timestamped mole photo; analyse pixels and compare with the previous photo of the same spot. */
molesRouter.post('/', imageUpload.single('image'), async (req, res) => {
  const body = parse(moleBodySchema, req.body ?? {});
  if (!req.file) throw new ApiError(400, 'Please attach a mole photo (multipart field "image")');

  const locationLabel = body.bodyLocation.replace(/\s+/g, ' ').trim();
  const stored = await storeImage(req.file.buffer, 'moles');
  const metrics = await analyzeMolePixels(stored.buffer);

  const previousDoc = metrics.detected
    ? await MoleLog.findOne({
        userId: req.user!.id,
        bodyLocation: { $regex: `^${escapeRegex(locationLabel)}$`, $options: 'i' },
        'metrics.detected': true,
      }).sort({ createdAt: -1 })
    : null;

  const comparison = compareMoleMetrics(
    previousDoc ? { id: String(previousDoc._id), metrics: previousDoc.metrics } : null,
    metrics
  );

  const { data: ai, source } = await generateStructured({
    system: MOLE_ANALYSIS_SYSTEM,
    prompt: buildMolePrompt({
      bodyLocation: locationLabel,
      estimatedDiameterMm: body.estimatedDiameterMm ?? null,
      notes: body.notes,
      metrics,
      comparison,
      previousMetrics: previousDoc ? previousDoc.metrics : null,
    }),
    schema: moleAiGeminiSchema,
    validator: moleAiSchema,
    fallback: () => moleAiFallback({ metrics, comparison, hasPrevious: !!previousDoc }),
    temperature: 0.35,
  });

  const physicalAreaMm2 =
    body.estimatedDiameterMm !== undefined
      ? Math.round(Math.PI * Math.pow(body.estimatedDiameterMm / 2, 2) * 100) / 100
      : null;

  const log = await MoleLog.create({
    userId: req.user!.id,
    bodyLocation: locationLabel,
    imageUrl: stored.url,
    estimatedDiameterMm: body.estimatedDiameterMm,
    physicalAreaMm2,
    notes: body.notes,
    metrics,
    comparison: {
      previousId: comparison.previousId,
      areaChangePct: comparison.areaChangePct,
      irregularityDelta: comparison.irregularityDelta,
      alertLevel: comparison.alertLevel,
      message: comparison.message,
    },
    aiSummary: ai.summary,
    aiSource: source,
  });

  res.status(201).json({ log, disclaimer: MOLE_DISCLAIMER });
});

/** GET /api/moles — the user's mole logs, newest first. */
molesRouter.get('/', async (req, res) => {
  const logs = await MoleLog.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(60).lean();
  res.json({ logs, disclaimer: MOLE_DISCLAIMER });
});

/** DELETE /api/moles/:id */
molesRouter.delete('/:id', async (req, res) => {
  const deleted = await MoleLog.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
  if (!deleted) throw new ApiError(404, 'Mole log not found');
  res.json({ ok: true });
});
