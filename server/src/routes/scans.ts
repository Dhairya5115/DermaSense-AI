import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
import { Scan, UNDERTONES } from '../models/Scan.js';
import {
  FACE_ANALYSIS_SYSTEM,
  buildFaceAnalysisPrompt,
  faceAnalysisFallback,
  faceAnalysisGeminiSchema,
  faceAnalysisSchema,
} from '../prompts/faceAnalysis.js';
import {
  PROGRESS_TIMELINE_SYSTEM,
  buildProgressTimelinePrompt,
  progressTimelineFallback,
  progressTimelineGeminiSchema,
  progressTimelineSchema,
} from '../prompts/progressTimeline.js';
import { generateStructured } from '../services/gemini.js';
import { storeImage } from '../services/storage.js';
import { ApiError, parse } from '../utils/http.js';

export const scansRouter = Router();
scansRouter.use(requireAuth);

const skinToneInputSchema = z.object({
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'hex must be #RRGGBB'),
  undertone: z.enum(UNDERTONES),
  shadeCategory: z.string().trim().min(2).max(40),
});

function extractImage(req: Request): { buffer: Buffer; mimeType: string } {
  if (req.file) return { buffer: req.file.buffer, mimeType: req.file.mimetype };
  const raw = typeof req.body?.imageBase64 === 'string' ? (req.body.imageBase64 as string) : '';
  if (!raw.trim()) {
    throw new ApiError(400, 'Please upload a selfie image (multipart field "image" or JSON "imageBase64")');
  }
  const match = /^data:([^;]+);base64,(.+)$/s.exec(raw.trim());
  const base64 = match ? match[2] : raw.trim();
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length < 200) throw new ApiError(400, 'Image data is empty or too small');
  const mimeType = match?.[1] ?? (typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : 'image/jpeg');
  return { buffer, mimeType };
}

function readSkinTone(req: Request) {
  const raw = req.body?.skinTone;
  if (raw === undefined || raw === null || raw === '') return undefined;
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      throw new ApiError(400, 'skinTone must be valid JSON');
    }
  }
  return parse(skinToneInputSchema, obj);
}

/** POST /api/scans/analyze — upload a selfie, get zone-wise AI analysis + hair/beard + skin tone. */
scansRouter.post('/analyze', imageUpload.single('image'), async (req, res) => {
  const user = req.user!;
  const clientSkinTone = readSkinTone(req);
  const { buffer } = extractImage(req);
  const stored = await storeImage(buffer, 'scans');

  const seed = crypto.createHash('sha256').update(stored.buffer).update(user.id).digest('hex');
  const prompt = buildFaceAnalysisPrompt({
    skinType: user.skinType,
    city: user.city,
    age: user.age,
    clientSkinTone: clientSkinTone ?? null,
  });

  const { data, source } = await generateStructured({
    system: FACE_ANALYSIS_SYSTEM,
    prompt,
    schema: faceAnalysisGeminiSchema,
    validator: faceAnalysisSchema,
    image: { data: stored.buffer.toString('base64'), mimeType: stored.mimeType },
    fallback: () =>
      faceAnalysisFallback({
        seed,
        skinType: user.skinType,
        clientSkinTone: clientSkinTone ?? null,
      }),
    temperature: 0.35,
  });

  const scan = await Scan.create({
    userId: user.id,
    imageUrl: stored.url,
    zones: data.zones,
    hairBeard: data.hairBeard,
    skinTone: clientSkinTone ?? data.skinTone,
    summary: data.summary,
    topConcerns: data.topConcerns,
    recommendations: data.recommendations,
    overallScore: data.overallScore,
    aiSource: source,
  });

  res.status(201).json({ scan });
});

/** GET /api/scans — the signed-in user's scan history (latest first). */
scansRouter.get('/', async (req, res) => {
  const scans = await Scan.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(30);
  res.json({ scans });
});

/** GET /api/scans/:id */
scansRouter.get('/:id', async (req, res) => {
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!scan) throw new ApiError(404, 'Scan not found');
  res.json({ scan });
});

/** POST /api/scans/:id/progress — AI-generated 4-week expected progress milestone timeline (cached on the scan). */
scansRouter.post('/:id/progress', async (req, res) => {
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!scan) throw new ApiError(404, 'Scan not found');

  if (scan.progressTimeline.length === 4 && scan.progressSummary) {
    res.json({ summary: scan.progressSummary, milestones: scan.progressTimeline, source: scan.aiSource, cached: true });
    return;
  }

  const zones = scan.zones as unknown as Record<
    'forehead' | 'nose' | 'cheeks' | 'chin',
    { oiliness: number; dryness: number; acneScore: number; notes: string }
  >;
  const { data, source } = await generateStructured({
    system: PROGRESS_TIMELINE_SYSTEM,
    prompt: buildProgressTimelinePrompt({
      overallScore: scan.overallScore,
      skinType: req.user!.skinType,
      topConcerns: scan.topConcerns,
      summary: scan.summary,
      zones,
    }),
    schema: progressTimelineGeminiSchema,
    validator: progressTimelineSchema,
    fallback: () => progressTimelineFallback({ topConcerns: scan.topConcerns, zones }),
    temperature: 0.5,
  });

  // Keep the four milestones sorted by week.
  const milestones = [...data.milestones].sort((a, b) => a.week - b.week);
  scan.set('progressSummary', data.summary);
  scan.set('progressTimeline', milestones);
  await scan.save();

  res.json({ summary: data.summary, milestones, source, cached: false });
});
