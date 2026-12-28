import { Type } from '@google/genai';
import { z } from 'zod';
import type { SkinType } from '../models/User.js';

const milestoneSchema = z.object({
  week: z.number().int().min(1).max(4),
  title: z.string().min(3).max(80),
  expectation: z.string().min(15).max(400),
  tip: z.string().min(5).max(300),
});

export const progressTimelineSchema = z.object({
  summary: z.string().min(20).max(600),
  milestones: z.array(milestoneSchema).length(4),
});

export type ProgressTimeline = z.infer<typeof progressTimelineSchema>;

export const progressTimelineGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: 'One or two realistic sentences about what 4 weeks of consistency can and cannot do' },
    milestones: {
      type: Type.ARRAY,
      description: 'Exactly 4 milestones, one for each week (week 1, 2, 3, 4) in order',
      items: {
        type: Type.OBJECT,
        properties: {
          week: { type: Type.INTEGER },
          title: { type: Type.STRING, description: 'Short milestone title, e.g. "Barrier settles"' },
          expectation: { type: Type.STRING, description: 'What the user can realistically expect to notice this week' },
          tip: { type: Type.STRING, description: 'One action to take this week' },
        },
        required: ['week', 'title', 'expectation', 'tip'],
        propertyOrdering: ['week', 'title', 'expectation', 'tip'],
      },
    },
  },
  required: ['summary', 'milestones'],
  propertyOrdering: ['summary', 'milestones'],
};

export const PROGRESS_TIMELINE_SYSTEM = `You are DermaSense AI's skin-progress coach.
Given a baseline face scan (zone scores, concerns, skin tone), create a realistic "4-Week Expected Progress" timeline.
Rules:
- Use general, evidence-informed cosmetic expectations: barrier adjustment in weeks 1-2, gradual texture/breakout improvements from week 2-3, visible tone/mark improvements by week 4-8. Retinoids and acne treatments can cause mild purging early — mention it gently if relevant.
- Never promise dramatic results, cures or precise medical outcomes. Use phrases like "many people notice", "you may see".
- Each milestone must have week (1-4), a short title, a specific expectation tied to this user's concerns, and one practical weekly tip.
- Keep it encouraging and concise. Return valid JSON only.`;

export function buildProgressTimelinePrompt(ctx: {
  overallScore: number;
  skinType?: SkinType | null;
  topConcerns: string[];
  summary: string;
  zones: Record<'forehead' | 'nose' | 'cheeks' | 'chin', { oiliness: number; dryness: number; acneScore: number }>;
}): string {
  const z = ctx.zones;
  const fmt = (name: string, v: { oiliness: number; dryness: number; acneScore: number }) =>
    `${name}: oiliness ${v.oiliness}, dryness ${v.dryness}, acne ${v.acneScore}`;
  return [
    'BASELINE SCAN:',
    `Overall score: ${ctx.overallScore}/100`,
    `Skin type: ${ctx.skinType ?? 'not stated'}`,
    `Top concerns: ${ctx.topConcerns.join(', ') || 'none listed'}`,
    'Zones:',
    fmt('forehead', z.forehead),
    fmt('nose', z.nose),
    fmt('cheeks', z.cheeks),
    fmt('chin', z.chin),
    `Baseline summary: ${ctx.summary}`,
    '',
    'Generate the JSON with exactly four milestones (week 1, 2, 3, 4) and a summary.',
  ].join('\n');
}

export function progressTimelineFallback(ctx: {
  topConcerns: string[];
  zones: Record<'forehead' | 'nose' | 'cheeks' | 'chin', { oiliness: number; dryness: number; acneScore: number }>;
}): ProgressTimeline {
  const z = ctx.zones;
  const avgAcne = Math.round((z.forehead.acneScore + z.nose.acneScore + z.cheeks.acneScore + z.chin.acneScore) / 4);
  const avgDry = Math.round((z.forehead.dryness + z.nose.dryness + z.cheeks.dryness + z.chin.dryness) / 4);
  const avgOil = Math.round((z.forehead.oiliness + z.nose.oiliness + z.cheeks.oiliness + z.chin.oiliness) / 4);

  const concerns = ctx.topConcerns.join(', ').toLowerCase() || 'your skin concerns';
  const acneFocused = avgAcne >= 38;
  const dryFocused = avgDry >= 42 && avgDry >= avgOil;
  const oilFocused = avgOil >= 48;

  const week1 = dryFocused
    ? 'Tightness starts to ease as you layer a gentle cleanser with a ceramide moisturiser. Any stinging should settle within a few days.'
    : oilFocused
      ? 'Shine may look similar at first while your skin adjusts to a non-stripping routine. Do not over-wash — oil usually calms once the barrier is balanced.'
      : 'Your skin begins adjusting to the new routine. Keep things simple and give it 7–10 days before judging any product.';

  const week2 = acneFocused
    ? 'Inflammation starts to calm and new bumps generally become less frequent. Existing marks may look slightly darker before they fade — this is normal.'
    : dryFocused
      ? 'Flaking should be noticeably reduced and skin feels softer and more comfortable, even in air-conditioned rooms.'
      : 'Hydration improves and skin feels softer and more supple. Fine dehydration lines begin to plump up.';

  const week3 = acneFocused
    ? 'With consistent use of salicylic acid or niacinamide, congestion looks smoother and post-acne marks begin to fade. Mild purging can happen around now — don’t stop unless it burns.'
    : oilFocused
      ? 'Oil production looks more balanced through the day, pores appear slightly refined and makeup or sunscreen sits more evenly.'
      : 'Cell turnover picks up: texture looks smoother and tone appears more even and fresh.';

  const week4 = acneFocused
    ? `Most people notice fewer new breakouts, calmer skin and lighter marks by now. Take a fresh scan to compare your ${concerns}.`
    : `By week 4 many people see a healthier glow, more even tone and calmer ${concerns}. Take a fresh scan to compare your progress.`;

  return {
    summary: `Based on your baseline scan, expect gradual — not overnight — change. Weeks 1–2 are about calming and hydrating (${dryFocused ? 'barrier repair is your priority' : oilFocused ? 'balancing oil without stripping' : 'building consistency'}), while weeks 3–4 are when texture, breakouts and tone usually start to visibly improve. Daily sunscreen and consistency decide how much progress you see.`,
    milestones: [
      {
        week: 1,
        title: dryFocused ? 'Comfort returns' : 'Routine reset',
        expectation: week1,
        tip: 'Stick to three steps: gentle cleanser, moisturiser and broad-spectrum SPF 30–50 every morning. Patch-test any new active.',
      },
      {
        week: 2,
        title: acneFocused ? 'Inflammation calms' : dryFocused ? 'Barrier rebuilds' : oilFocused ? 'Oil balances' : 'Hydration improves',
        expectation: week2,
        tip: acneFocused
          ? 'Introduce salicylic acid or niacinamide 2–3 times a week; apply moisturiser first if your skin feels sensitive.'
          : 'Apply hydrating layers on damp skin and log your sleep, water and breakouts daily to spot triggers.',
      },
      {
        week: 3,
        title: 'Renewal & clarity',
        expectation: week3,
        tip: 'Keep morning sunscreen non-negotiable and don’t add more than one new product in the same week.',
      },
      {
        week: 4,
        title: 'Checkpoint scan',
        expectation: week4,
        tip: 'Re-take your DermaSense selfie in similar lighting and compare zone scores. If concerns are worsening or painful, consult a dermatologist.',
      },
    ],
  };
}
