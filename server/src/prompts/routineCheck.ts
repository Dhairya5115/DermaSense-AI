import { Type } from '@google/genai';
import { z } from 'zod';
import type { EngineConflict, RoutineItem, RoutineSchedule } from '../services/conflictEngine.js';
import { INGREDIENT_LABELS } from '../services/conflictEngine.js';

export const routineAdviceSchema = z.object({
  summary: z.string().min(20).max(900),
  cautions: z.array(z.string().min(5).max(400)).max(6),
  layeringTips: z.array(z.string().min(5).max(400)).min(2).max(8),
});

export type RoutineAdvice = z.infer<typeof routineAdviceSchema>;

export const routineAdviceGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: '2-3 sentence verdict on the routine and its biggest risk' },
    cautions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Specific cautions for conflicts or irritating items (may be empty if the routine is fully safe)',
    },
    layeringTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Ordered, practical AM/PM layering steps: cleanse → treat → hydrate → moisturise → sunscreen',
    },
  },
  required: ['summary', 'cautions', 'layeringTips'],
  propertyOrdering: ['summary', 'cautions', 'layeringTips'],
};

export const ROUTINE_CHECK_SYSTEM = `You are a careful cosmetic skincare formulator and routine coach for DermaSense AI (India).
You receive a user's routine items, the ingredient tokens detected in them, and the conflicts already found by a deterministic rules engine.
Rules:
- Trust the rules engine's conflicts. Never invent a new "conflict" between ingredients that the engine marked safe; if you believe an extra caution is warranted, phrase it as a layering tip, not a conflict.
- Be practical about Indian product habits, humidity and sun exposure.
- Explain WHAT to do tonight (separate AM/PM, alternate nights, wait times, buffering, sunscreen) rather than only saying "don't mix".
- Do not prescribe medicines or claim to treat disease. Recommend seeing a dermatologist for persistent or severe issues.
- Return valid JSON only.`;

export function buildRoutineCheckPrompt(
  items: RoutineItem[],
  conflicts: EngineConflict[],
  schedule: RoutineSchedule
): string {
  const itemLines = items.map(
    (item, i) =>
      `${i + 1}. "${item.label}"${item.matchedProduct ? ` (matched product: ${item.matchedProduct})` : ''} → detected: ${
        item.tokens.length ? item.tokens.map((t) => INGREDIENT_LABELS[t] ?? t).join(', ') : 'no active conflict ingredient detected'
      }`
  );
  const conflictLines = conflicts.length
    ? conflicts.map((c) => `- [${c.severity.toUpperCase()}] ${c.ingredientA} × ${c.ingredientB} in "${c.itemA}" + "${c.itemB}": ${c.reason}`)
    : ['- None found by the rules engine.'];
  return [
    'USER ROUTINE ITEMS:',
    ...itemLines,
    '',
    'RULES-ENGINE CONFLICTS:',
    ...conflictLines,
    '',
    'RULES-ENGINE SUGGESTED SCHEDULE:',
    `AM: ${schedule.am.join(', ') || '—'}`,
    `PM: ${schedule.pm.join(', ') || '—'}`,
    `Avoid together: ${schedule.avoid.join(' | ') || '—'}`,
    '',
    'Write the JSON advice object: summary, cautions, layeringTips.',
  ].join('\n');
}

export function routineAdviceFallback(
  items: RoutineItem[],
  conflicts: EngineConflict[],
  schedule: RoutineSchedule
): RoutineAdvice {
  const high = conflicts.filter((c) => c.severity === 'high');
  const medium = conflicts.filter((c) => c.severity === 'medium');
  const unknown = items.filter((i) => i.tokens.length === 0);

  const summary =
    conflicts.length === 0
      ? `No ingredient conflicts were found across your ${items.length} item${items.length > 1 ? 's' : ''}. This routine can work well as long as you layer from thinnest to thickest and wear sunscreen every morning.`
      : `We found ${conflicts.length} potential conflict${conflicts.length > 1 ? 's' : ''} in your routine — ${high.length} high-risk and ${medium.length} medium-risk. The biggest issue is ${conflicts[0].ingredientA} combined with ${conflicts[0].ingredientB} via "${conflicts[0].itemA}" and "${conflicts[0].itemB}". Separate them as shown in the AM/PM plan instead of layering them together.`;

  const cautions: string[] = conflicts.map((c) => `${c.ingredientA} × ${c.ingredientB}: ${c.recommendation}`);
  if (schedule.notes.length) cautions.push(...schedule.notes);
  if (unknown.length) {
    cautions.push(
      `We could not identify an active ingredient in: ${unknown.map((u) => `"${u.label}"`).join(', ')}. Check the ingredient list or add the active ingredient name (e.g. "Retinol") for a more accurate check.`
    );
  }

  const layeringTips: string[] = [
    'Cleanse with a gentle, non-stripping face wash, then pat dry — do not rub.',
    schedule.am.length
      ? `Morning (thinnest → thickest): ${schedule.am.join(' → ')}.`
      : 'Morning: gentle cleanser → moisturiser → sunscreen.',
    schedule.pm.length
      ? `Night: ${schedule.pm.join(' → ')}. Wait 1–2 minutes between layers; let actives absorb before moisturiser.`
      : 'Night: gentle cleanser → treatment (if any) → moisturiser.',
  ];
  if (high.length) {
    layeringTips.push('Never apply two high-risk actives on the same night — alternate nights and keep a barrier-repair night in between.');
  }
  layeringTips.push('If you feel stinging, burning or peeling, stop the new active for 3–4 days and return to a plain moisturiser + sunscreen.');

  return { summary, cautions: cautions.slice(0, 6), layeringTips: layeringTips.slice(0, 8) };
}
