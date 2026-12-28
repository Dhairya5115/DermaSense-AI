import { Type } from '@google/genai';
import { z } from 'zod';
import type { MoleMetrics } from '../models/MoleLog.js';

export type MoleComparisonInput = {
  previousId?: string | null;
  areaChangePct: number | null;
  irregularityDelta: number | null;
  alertLevel: string;
  message: string;
};

export const moleAiSchema = z.object({
  summary: z.string().min(20).max(900),
  riskLevel: z.enum(['low', 'moderate', 'high']),
});

export type MoleAiResult = z.infer<typeof moleAiSchema>;

export const moleAiGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        'A calm, jargon-light explanation (3-5 sentences) of the measured pixel metrics and any change since the previous photo. Always state that this is not a medical diagnosis and advise seeing a dermatologist when changes are flagged.',
    },
    riskLevel: {
      type: Type.STRING,
      enum: ['low', 'moderate', 'high'],
      description: 'Screening priority based only on the provided metrics (not a diagnosis)',
    },
  },
  required: ['summary', 'riskLevel'],
  propertyOrdering: ['summary', 'riskLevel'],
};

export const MOLE_ANALYSIS_SYSTEM = `You are the mole-tracking screening assistant inside DermaSense AI.
You receive objective pixel measurements taken from a user's mole photo and a comparison with their previous photo of the same body location.
Rules:
- You are NOT a doctor and must never diagnose melanoma, cancer or any disease. Always describe the result as a screening observation that is "not a medical diagnosis".
- Explain what the numbers mean in simple words: relative area (% of photo), border irregularity (0 = round, higher = more irregular), asymmetry (0 = symmetrical).
- Also mention the ABCDE warning signs (Asymmetry, Border irregularity, Colour variation, Diameter > 6 mm, Evolving) when relevant.
- If alertLevel is "alert" or "watch", clearly but calmly recommend a dermatologist review. If baseline/no change, reassure and suggest monthly monitoring in consistent lighting.
- Never invent measurements that are not in the data. Keep it under 130 words. Return valid JSON only.`;

export function buildMolePrompt(input: {
  bodyLocation: string;
  estimatedDiameterMm?: number | null;
  notes?: string;
  metrics: MoleMetrics;
  comparison: MoleComparisonInput;
  previousMetrics?: MoleMetrics | null;
}): string {
  const { metrics: m, comparison: c } = input;
  return [
    `BODY LOCATION: ${input.bodyLocation}`,
    `USER-ESTIMATED DIAMETER: ${input.estimatedDiameterMm ? `${input.estimatedDiameterMm} mm` : 'not provided'}`,
    `USER NOTES: ${input.notes?.trim() || '—'}`,
    '',
    'CURRENT PHOTO METRICS:',
    `detected=${m.detected}, relative area=${m.areaPercent}% of frame, border irregularity=${m.borderIrregularity}/100, asymmetry=${m.asymmetry}/100, circularity=${m.circularity}, confidence=${m.confidence}/100.`,
    '',
    'COMPARISON WITH PREVIOUS PHOTO:',
    input.previousMetrics
      ? `previous area=${input.previousMetrics.areaPercent}%, previous border irregularity=${input.previousMetrics.borderIrregularity}, previous asymmetry=${input.previousMetrics.asymmetry}.`
      : 'No previous photo for this body location (this is the baseline).',
    `alertLevel=${c.alertLevel}, areaChangePct=${c.areaChangePct ?? 'n/a'}, irregularityDelta=${c.irregularityDelta ?? 'n/a'}.`,
    `engine message: ${c.message}`,
    '',
    'Write the JSON summary + riskLevel.',
  ].join('\n');
}

export function moleAiFallback(input: {
  metrics: MoleMetrics;
  comparison: MoleComparisonInput;
  hasPrevious: boolean;
}): MoleAiResult {
  const { metrics: m, comparison: c } = input;
  if (!m.detected) {
    return {
      riskLevel: 'low',
      summary:
        'We could not clearly detect a distinct mole or spot in this photo, so no measurements were compared. This is not a medical diagnosis. Try again in bright, even daylight with the spot centred and the camera 10–15 cm away, or show any changing spot to a dermatologist.',
    };
  }

  const riskLevel: MoleAiResult['riskLevel'] = c.alertLevel === 'alert' ? 'high' : c.alertLevel === 'watch' ? 'moderate' : 'low';
  const sizeLine = `The spot covers about ${m.areaPercent}% of the photo with a border irregularity score of ${m.borderIrregularity}/100 and asymmetry of ${m.asymmetry}/100 (0 means perfectly round and symmetrical).`;
  const changeLine = input.hasPrevious
    ? c.alertLevel === 'alert'
      ? `Compared with your previous photo there is a change worth checking: ${c.message}`
      : c.alertLevel === 'watch'
        ? `There is a mild change from your last photo: ${c.message}`
        : 'Compared with your previous photo, the spot looks stable. Keep taking monthly photos in the same lighting.'
    : 'This photo is saved as your baseline — we will compare future photos of this spot against it.';

  const advice =
    c.alertLevel === 'alert' || c.alertLevel === 'watch'
      ? 'Remember the ABCDE signs — Asymmetry, Border irregularity, Colour variation, Diameter over 6 mm and Evolving shape — and have a dermatologist examine any changing or new spot. This screening is not a medical diagnosis.'
      : 'Keep monitoring monthly and see a dermatologist if you notice the spot growing, changing colour, itching or bleeding. This screening is not a medical diagnosis.';

  return { riskLevel, summary: `${sizeLine} ${changeLine} ${advice}` };
}
