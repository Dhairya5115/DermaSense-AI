import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { DailyLog } from '../models/DailyLog.js';
import {
  LIFESTYLE_INSIGHTS_SYSTEM,
  buildLifestyleInsightsPrompt,
  lifestyleAiFallback,
  lifestyleAiGeminiSchema,
  lifestyleAiSchema,
} from '../prompts/lifestyleInsights.js';
import { generateStructured } from '../services/gemini.js';
import { computeLifestyleStats, type LogPoint } from '../services/lifestyleStats.js';
import { ApiError, parse, startOfUtcDay, toDayKey } from '../utils/http.js';

export const logsRouter = Router();
logsRouter.use(requireAuth);

const logBodySchema = z.object({
  date: z.string().trim().min(8).max(40).optional(),
  waterLiters: z.coerce.number().min(0, 'Water intake cannot be negative').max(10, 'That seems too high — max 10 L'),
  sleepHours: z.coerce.number().min(0).max(16, 'Max 16 hours'),
  junkFoodLevel: z.coerce.number().int().min(1).max(5),
  stressLevel: z.coerce.number().int().min(1).max(5),
  periodDay: z
    .preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean().optional().default(false)),
  newProductUsed: z.string().trim().max(120).optional().default(''),
  breakoutSeverity: z.coerce.number().int().min(1).max(5),
});

const daysQuerySchema = z.object({
  days: z.preprocess((v) => (v === '' || v === undefined ? undefined : v), z.coerce.number().int().min(1).max(120).optional()),
});

function windowStart(days: number): Date {
  const today = startOfUtcDay(new Date());
  return new Date(today.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
}

/** POST /api/logs — create or update (upsert) one daily quick-log for the signed-in user. */
logsRouter.post('/', async (req, res) => {
  const body = parse(logBodySchema, req.body);
  const date = startOfUtcDay(body.date ?? new Date());
  if (date.getTime() > Date.now() + 36 * 60 * 60 * 1000) {
    throw new ApiError(400, 'You cannot log a future date');
  }

  const fields = {
    waterLiters: body.waterLiters,
    sleepHours: body.sleepHours,
    junkFoodLevel: body.junkFoodLevel,
    stressLevel: body.stressLevel,
    periodDay: body.periodDay,
    newProductUsed: body.newProductUsed,
    breakoutSeverity: body.breakoutSeverity,
  };

  const existing = await DailyLog.findOne({ userId: req.user!.id, date });
  let log;
  if (existing) {
    existing.set(fields);
    log = await existing.save();
  } else {
    log = await DailyLog.create({ userId: req.user!.id, date, ...fields });
  }
  res.status(existing ? 200 : 201).json({ log, updated: !!existing });
});

/** GET /api/logs?days=30 — ascending logs for charting. */
logsRouter.get('/', async (req, res) => {
  const q = parse(daysQuerySchema, req.query);
  const days = q.days ?? 30;
  const logs = await DailyLog.find({ userId: req.user!.id, date: { $gte: windowStart(days) } }).sort({ date: 1 });
  res.json({ days, logs });
});

/** GET /api/logs/insights?days=30 — stats + Gemini/fallback natural-language correlations. */
logsRouter.get('/insights', async (req, res) => {
  const q = parse(daysQuerySchema, req.query);
  const days = Math.min(90, Math.max(7, q.days ?? 30));
  const docs = await DailyLog.find({ userId: req.user!.id, date: { $gte: windowStart(days) } }).sort({ date: 1 });

  const points: LogPoint[] = docs.map((d) => ({
    date: toDayKey(d.date),
    waterLiters: d.waterLiters,
    sleepHours: d.sleepHours,
    junkFoodLevel: d.junkFoodLevel,
    stressLevel: d.stressLevel,
    periodDay: d.periodDay,
    breakoutSeverity: d.breakoutSeverity,
  }));

  const engineStats = computeLifestyleStats(points, days);
  const stats = {
    entries: engineStats.entries,
    rangeStart: engineStats.rangeStart,
    rangeEnd: engineStats.rangeEnd,
    avgSleep: engineStats.avgSleep,
    avgWater: engineStats.avgWater,
    avgJunk: engineStats.avgJunk,
    avgStress: engineStats.avgStress,
    avgBreakout: engineStats.avgBreakout,
    calmDays: engineStats.calmDays,
    flareDays: engineStats.flareDays,
    periodDayAvgBreakout: engineStats.periodDayAvgBreakout,
    otherDayAvgBreakout: engineStats.otherDayAvgBreakout,
  };

  if (points.length < 3) {
    res.json({
      hasEnoughData: false,
      days,
      entries: points.length,
      stats,
      summary:
        'Log at least 3 days (ideally 14–30) of sleep, water, stress and breakouts so DermaSense can look for patterns in your skin.',
      insights: [],
      correlations: [],
      source: 'heuristic',
    });
    return;
  }

  const periodDays = points.filter((p) => p.periodDay).length;
  const { data, source } = await generateStructured({
    system: LIFESTYLE_INSIGHTS_SYSTEM,
    prompt: buildLifestyleInsightsPrompt(engineStats, points, periodDays),
    schema: lifestyleAiGeminiSchema,
    validator: lifestyleAiSchema,
    fallback: () => lifestyleAiFallback(engineStats),
    temperature: 0.4,
  });

  res.json({
    hasEnoughData: true,
    days,
    entries: points.length,
    stats,
    summary: data.summary,
    insights: data.insights,
    correlations: data.correlations,
    source,
  });
});

/** DELETE /api/logs/:id */
logsRouter.delete('/:id', async (req, res) => {
  const deleted = await DailyLog.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
  if (!deleted) throw new ApiError(404, 'Log entry not found');
  res.json({ ok: true });
});
