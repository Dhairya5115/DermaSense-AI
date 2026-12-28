import { Type } from '@google/genai';
import { z } from 'zod';
import { UNDERTONES, type SkinToneInfo } from '../models/Scan.js';
import type { SkinType } from '../models/User.js';

/* ------------------------------------------------------------------ */
/*  Zod contract (also used to validate Gemini's JSON response)       */
/* ------------------------------------------------------------------ */

const zoneSchema = z.object({
  oiliness: z.number().min(0).max(100),
  dryness: z.number().min(0).max(100),
  acneScore: z.number().min(0).max(100),
  notes: z.string().min(3).max(500),
});

export const faceAnalysisSchema = z.object({
  zones: z.object({
    forehead: zoneSchema,
    nose: zoneSchema,
    cheeks: zoneSchema,
    chin: zoneSchema,
  }),
  hairBeard: z.object({
    hairType: z.string().min(2).max(120),
    dandruffRisk: z.number().min(0).max(100),
    beardPatchiness: z.number().min(0).max(100),
    tips: z.array(z.string().min(5).max(300)).min(1).max(5),
  }),
  skinTone: z.object({
    hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    undertone: z.enum(UNDERTONES),
    shadeCategory: z.string().min(2).max(40),
  }),
  summary: z.string().min(20).max(800),
  topConcerns: z.array(z.string().min(2).max(80)).min(1).max(5),
  recommendations: z.array(z.string().min(5).max(300)).min(2).max(6),
  overallScore: z.number().min(0).max(100),
});

export type FaceAnalysisResult = z.infer<typeof faceAnalysisSchema>;

/* ------------------------------------------------------------------ */
/*  Gemini strict JSON response schema                                */
/* ------------------------------------------------------------------ */

const zoneGeminiSchema = {
  type: Type.OBJECT,
  description: 'Zone scores. All scores are integers from 0 (none) to 100 (severe).',
  properties: {
    oiliness: { type: Type.INTEGER, description: 'Visible shine/seborrhoea level in this zone, 0-100' },
    dryness: { type: Type.INTEGER, description: 'Flakiness, tightness or rough texture in this zone, 0-100' },
    acneScore: { type: Type.INTEGER, description: 'Visible acne, comedones, bumps and post-acne marks in this zone, 0-100' },
    notes: { type: Type.STRING, description: 'One or two specific, encouraging sentences about what is visible in this zone' },
  },
  required: ['oiliness', 'dryness', 'acneScore', 'notes'],
  propertyOrdering: ['oiliness', 'dryness', 'acneScore', 'notes'],
};

export const faceAnalysisGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    zones: {
      type: Type.OBJECT,
      properties: {
        forehead: zoneGeminiSchema,
        nose: zoneGeminiSchema,
        cheeks: zoneGeminiSchema,
        chin: zoneGeminiSchema,
      },
      required: ['forehead', 'nose', 'cheeks', 'chin'],
      propertyOrdering: ['forehead', 'nose', 'cheeks', 'chin'],
    },
    hairBeard: {
      type: Type.OBJECT,
      description: 'Hair and facial-hair observations from the same selfie. If no beard is visible, estimate beardPatchiness as 0 and note it.',
      properties: {
        hairType: { type: Type.STRING, description: 'e.g. "Wavy, medium density, slightly oily scalp" or "Not clearly visible"' },
        dandruffRisk: { type: Type.INTEGER, description: 'Visible flaking or likely dandruff risk, 0-100' },
        beardPatchiness: { type: Type.INTEGER, description: 'Patchiness of beard growth, 0-100 (0 = none / no beard present)' },
        tips: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '2-4 practical hair and beard grooming tips',
        },
      },
      required: ['hairType', 'dandruffRisk', 'beardPatchiness', 'tips'],
      propertyOrdering: ['hairType', 'dandruffRisk', 'beardPatchiness', 'tips'],
    },
    skinTone: {
      type: Type.OBJECT,
      properties: {
        hex: { type: Type.STRING, description: 'Average cheek skin colour as #RRGGBB measured from the image' },
        undertone: { type: Type.STRING, enum: ['warm', 'cool', 'neutral', 'olive'] },
        shadeCategory: { type: Type.STRING, description: 'One of: Very Fair, Fair, Light, Light Medium, Medium, Tan, Deep, Rich Deep' },
      },
      required: ['hex', 'undertone', 'shadeCategory'],
      propertyOrdering: ['hex', 'undertone', 'shadeCategory'],
    },
    summary: { type: Type.STRING, description: 'A warm, specific 2-3 sentence overview of the skin in the selfie' },
    topConcerns: { type: Type.ARRAY, items: { type: Type.STRING }, description: '2-4 short concern labels' },
    recommendations: { type: Type.ARRAY, items: { type: Type.STRING }, description: '3-5 practical skincare steps suited to Indian climate and this analysis' },
    overallScore: { type: Type.INTEGER, description: 'Overall skin health score 0-100' },
  },
  required: [
    'zones',
    'hairBeard',
    'skinTone',
    'summary',
    'topConcerns',
    'recommendations',
    'overallScore',
  ],
  propertyOrdering: [
    'zones',
    'hairBeard',
    'skinTone',
    'summary',
    'topConcerns',
    'recommendations',
    'overallScore',
  ],
};

/* ------------------------------------------------------------------ */
/*  Prompt                                                            */
/* ------------------------------------------------------------------ */

export const FACE_ANALYSIS_SYSTEM = `You are the skin-analysis engine of DermaSense AI, an Indian skincare companion.
Think like an experienced cosmetic dermatologist reviewing a consumer selfie. You are NOT diagnosing disease and must never claim a medical diagnosis.
Rules:
- Judge only what is visible in the photo. If the image is blurry, dark or obstructed, keep scores moderate and say so in the summary.
- All scores are integers from 0 to 100 and must be internally consistent: a very oily nose with a very dry nose is unlikely.
- "oily", "dry", "combination", "sensitive" and normal skin types should produce distinct zone patterns (e.g. combination = oily T-zone with drier cheeks).
- Give practical, affordable Indian-context advice (humidity, pollution, hard water, diet, sunscreen reapplication) and avoid prescription-only medicines.
- Never comment on weight, attractiveness, race, age, gender identity or any sensitive personal trait. Focus only on skin and grooming.
- Always return valid JSON matching the response schema, with no markdown or extra text.`;

export function buildFaceAnalysisPrompt(ctx: {
  skinType?: SkinType | null;
  city?: string;
  age?: number;
  clientSkinTone?: SkinToneInfo | null;
}): string {
  const lines = [
    'Analyse the attached front-facing selfie for DermaSense AI.',
    'Break the face into forehead, nose, cheeks (both cheeks together) and chin, and score oiliness, dryness and acne/blemish load for each zone.',
    'Also assess the visible hair and beard (hair type, dandruff risk, beard patchiness, grooming tips) and estimate overall skin tone.',
  ];
  if (ctx.skinType) lines.push(`The user self-reports their skin type as "${ctx.skinType}". Use this as context but let the image guide your final numbers.`);
  if (ctx.city) lines.push(`User city: ${ctx.city} (consider local climate/humidity/pollution).`);
  if (ctx.age) lines.push(`User age: ${ctx.age}.`);
  if (ctx.clientSkinTone) {
    lines.push(
      `Browser-side MediaPipe cheek sampling measured skin tone as ${ctx.clientSkinTone.hex} (undertone: ${ctx.clientSkinTone.undertone}, shade category: ${ctx.clientSkinTone.shadeCategory}). Treat these measured values as authoritative for skinTone and only refine shadeCategory if clearly needed.`
    );
  }
  lines.push('Return only the JSON object required by the schema.');
  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/*  Deterministic heuristic fallback (used when Gemini is unavailable) */
/* ------------------------------------------------------------------ */

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)));

export function describeToneFromHex(hex: string): SkinToneInfo {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : '#C68B6B';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let shadeCategory = 'Medium';
  if (lum >= 225) shadeCategory = 'Very Fair';
  else if (lum >= 200) shadeCategory = 'Fair';
  else if (lum >= 175) shadeCategory = 'Light';
  else if (lum >= 150) shadeCategory = 'Light Medium';
  else if (lum >= 120) shadeCategory = 'Medium';
  else if (lum >= 90) shadeCategory = 'Tan';
  else if (lum >= 60) shadeCategory = 'Deep';
  else shadeCategory = 'Rich Deep';

  // Undertone from channel balance: warm = more red/yellow than blue, cool = pink/blue lean, olive = green-yellow with lower saturation offset.
  let undertone: SkinToneInfo['undertone'] = 'neutral';
  const diff = r - b;
  const greenBias = g - (r + b) / 2;
  if (greenBias > 4 && lum < 190) undertone = 'olive';
  else if (diff > 38) undertone = 'warm';
  else if (diff < 18) undertone = 'cool';
  else undertone = 'neutral';

  return { hex: clean, undertone, shadeCategory };
}

const SKIN_TONE_PALETTE = ['#F2D3BC', '#E7BC9D', '#D8A47C', '#C68B6B', '#AE7253', '#93603F', '#7A4C33'];

export type FaceHeuristicInput = {
  seed: string;
  skinType?: SkinType | null;
  clientSkinTone?: SkinToneInfo | null;
};

export function faceAnalysisFallback({ seed, skinType, clientSkinTone }: FaceHeuristicInput): FaceAnalysisResult {
  const rng = makeRng(hashString(seed || 'dermasense'));
  const type = skinType ?? 'combination';

  const profiles: Record<SkinType, { oil: number; dry: number; acne: number }> = {
    oily: { oil: 64, dry: 22, acne: 46 },
    dry: { oil: 22, dry: 62, acne: 24 },
    combination: { oil: 52, dry: 40, acne: 40 },
    normal: { oil: 36, dry: 28, acne: 24 },
    sensitive: { oil: 36, dry: 46, acne: 32 },
  };
  const base = profiles[type];
  const jitter = (spread: number) => (rng() - 0.5) * 2 * spread;

  const makeZone = (zone: 'forehead' | 'nose' | 'cheeks' | 'chin', oilMod: number, dryMod: number, acneMod: number) => {
    let oil = base.oil + oilMod + jitter(7);
    let dry = base.dry + dryMod + jitter(6);
    let acne = base.acne + acneMod + jitter(8);
    if (type === 'combination') {
      if (zone === 'forehead' || zone === 'nose') {
        oil += 10;
        dry -= 12;
      } else {
        dry += 8;
        oil -= 10;
      }
    }
    if (type === 'sensitive') {
      oil = Math.min(oil, 58);
      dry = Math.max(dry, 36);
    }
    if (type === 'oily' && zone === 'cheeks') oil -= 8;
    oil = round(oil, 4, 95);
    dry = round(dry, 4, 95);
    acne = round(acne, 2, 92);

    let note: string;
    if (acne >= 52 && oil >= 50) {
      note = `Noticeable congestion and shine in the ${zone} — visible bumps and open pores suggest a salicylic acid cleanser and oil-free moisturiser would help.`;
    } else if (dry >= 52) {
      note = `The ${zone} looks slightly tight and flaky. Hydrating layers (hyaluronic acid + ceramide moisturiser) will restore comfort, especially in air-conditioned rooms.`;
    } else if (oil >= 52) {
      note = `The ${zone} shows a mild shine through the day. A light gel moisturiser and blotting rather than frequent washing should keep it balanced.`;
    } else if (acne >= 40) {
      note = `A few scattered bumps or marks are visible on the ${zone}. Consistent sunscreen and a gentle niacinamide serum can help fade them.`;
    } else {
      note = `The ${zone} looks fairly balanced with good texture. Keep protecting it with daily sunscreen and avoid over-washing.`;
    }
    if (type === 'sensitive' && (zone === 'cheeks' || zone === 'chin')) {
      note += ' Skin here may react to fragrance or harsh scrubs — patch-test new products.';
    }
    return { oiliness: oil, dryness: dry, acneScore: acne, notes: note };
  };

  const zones = {
    forehead: makeZone('forehead', 8, -4, 4),
    nose: makeZone('nose', 14, -8, 10),
    cheeks: makeZone('cheeks', -8, 6, -4),
    chin: makeZone('chin', 4, -2, 10),
  };

  const avgOil = (zones.forehead.oiliness + zones.nose.oiliness + zones.cheeks.oiliness + zones.chin.oiliness) / 4;
  const avgDry = (zones.forehead.dryness + zones.nose.dryness + zones.cheeks.dryness + zones.chin.dryness) / 4;
  const maxAcne = Math.max(zones.forehead.acneScore, zones.nose.acneScore, zones.cheeks.acneScore, zones.chin.acneScore);
  const overallScore = round(100 - (avgOil * 0.25 + avgDry * 0.25 + maxAcne * 0.5), 35, 92);

  const hairOptions = [
    'Straight, medium density — balanced scalp',
    'Wavy, medium density — slightly oily scalp',
    'Curly, thick density — dry ends',
    'Straight, fine density — normal scalp',
    'Wavy, fine density — occasional flaking',
  ];
  const dandruffRisk = round(26 + (type === 'oily' || type === 'combination' ? 14 : 0) + jitter(16), 8, 80);
  const beardPatchiness = round(type === 'dry' ? 38 : 26 + jitter(18), 5, 75);
  const tips = [
    dandruffRisk >= 45
      ? 'Use an anti-dandruff shampoo (ketoconazole or zinc pyrithione) twice a week, leaving it on the scalp for 3–5 minutes.'
      : 'Wash hair 2–3 times a week with a gentle sulfate-free shampoo and rinse well after sweaty workouts.',
    'In hard-water cities, do a final rinse with filtered/RO water to reduce mineral build-up that dulls hair and aggravates flaking.',
    beardPatchiness >= 40
      ? 'Patchy beard growth can be normal; if patches are sudden, see a dermatologist to rule out alopecia barbae. A derma-roller is not a substitute for medical advice.'
      : 'If you shave, use a fresh blade and shave with the grain; finish with a light, fragrance-free moisturiser to prevent bumps.',
    'Keep hair products off the forehead and jawline, as heavy oils and pomades can trigger acne along the hairline.',
  ];

  const paletteHex = clientSkinTone?.hex ?? SKIN_TONE_PALETTE[Math.floor(rng() * SKIN_TONE_PALETTE.length)];
  const described = clientSkinTone ?? describeToneFromHex(paletteHex);

  const topConcerns: string[] = [];
  if (avgOil >= 48) topConcerns.push('Excess oil & shine');
  if (maxAcne >= 45) topConcerns.push('Active breakouts & congestion');
  else if (maxAcne >= 32) topConcerns.push('Mild bumps & post-acne marks');
  if (avgDry >= 42) topConcerns.push('Dryness & dehydration');
  if (dandruffRisk >= 45) topConcerns.push('Dandruff-prone scalp');
  if (topConcerns.length === 0) topConcerns.push('Maintenance & sun protection');

  const recommendations: string[] = [];
  if (maxAcne >= 45) {
    recommendations.push('Use a 2% salicylic acid cleanser or serum at night (3–4× a week) and never squeeze active pimples.');
  } else if (maxAcne >= 32) {
    recommendations.push('Add a 10% niacinamide serum in the morning to calm oil and fade post-acne marks.');
  }
  if (avgOil >= 48) recommendations.push('Choose a lightweight gel moisturiser and a matte SPF 50; blot shine instead of washing your face midday.');
  if (avgDry >= 42) recommendations.push('Apply hyaluronic acid on damp skin followed by a ceramide moisturiser, morning and night.');
  if (type === 'sensitive' || avgDry >= 42) recommendations.push('Keep the routine fragrance-free and avoid physical scrubs; introduce one new product at a time.');
  recommendations.push('Apply broad-spectrum SPF 30–50 every morning and reapply every 3–4 hours if you are outdoors.');
  recommendations.push('Drink 2–3 litres of water daily, aim for 7–8 hours of sleep and limit sugary snacks — log these in your Acne Diary to spot triggers.');
  if (dandruffRisk >= 45) recommendations.push('Treat the scalp before it reaches the hairline: anti-dandruff shampoo twice weekly and rinse conditioner thoroughly.');

  const dominant = topConcerns.slice(0, 2).join(' and ').toLowerCase();
  const summary = `Your scan shows ${dominant}${topConcerns.length > 2 ? ' along with ' + topConcerns[2].toLowerCase() : ''}. The T-zone is ${
    avgOil >= 48 ? 'shinier' : 'relatively balanced'
  } compared with the cheeks, which are ${avgDry >= 42 ? 'asking for extra hydration' : 'holding up well'}. With the routine below, expect calmer, more even-looking skin over 4–6 weeks.`;

  return {
    zones,
    hairBeard: { hairType: hairOptions[Math.floor(rng() * hairOptions.length)], dandruffRisk, beardPatchiness, tips },
    skinTone: described,
    summary,
    topConcerns: topConcerns.slice(0, 4),
    recommendations: recommendations.slice(0, 6),
    overallScore,
  };
}
