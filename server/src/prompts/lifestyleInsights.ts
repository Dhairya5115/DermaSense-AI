import { Type } from '@google/genai';
import { z } from 'zod';
import type { LifestyleStats, LogPoint } from '../services/lifestyleStats.js';

export const lifestyleAiSchema = z.object({
  summary: z.string().min(15).max(700),
  insights: z.array(z.string().min(10).max(400)).min(1).max(6),
  correlations: z
    .array(
      z.object({
        factor: z.string().min(2).max(40),
        direction: z.enum(['risk', 'protective']),
        strength: z.enum(['strong', 'moderate', 'emerging']),
        evidence: z.string().min(5).max(300),
      })
    )
    .max(6),
});

export type LifestyleAiResult = z.infer<typeof lifestyleAiSchema>;

export const lifestyleAiGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: '2-3 sentence plain-language summary of the last few weeks' },
    insights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3-5 natural-language correlation insights, e.g. "Breakouts spiked on weeks with under 6 hours of sleep."',
    },
    correlations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          factor: { type: Type.STRING, description: 'Sleep, Hydration, Junk food, Stress or Period cycle' },
          direction: { type: Type.STRING, enum: ['risk', 'protective'] },
          strength: { type: Type.STRING, enum: ['strong', 'moderate', 'emerging'] },
          evidence: { type: Type.STRING, description: 'Short stat-backed evidence sentence' },
        },
        required: ['factor', 'direction', 'strength', 'evidence'],
        propertyOrdering: ['factor', 'direction', 'strength', 'evidence'],
      },
    },
  },
  required: ['summary', 'insights', 'correlations'],
  propertyOrdering: ['summary', 'insights', 'correlations'],
};

export const LIFESTYLE_INSIGHTS_SYSTEM = `You are DermaSense AI's lifestyle-and-acne pattern analyst.
You receive self-reported daily logs (sleep, water, junk food, stress, period day, breakout severity 1-5) and statistics already computed by the app.
Rules:
- Ground every claim in the numbers provided. Never invent days, values or factors that are not in the data.
- Say "linked with" / "associated with" / "pattern" — never claim causation or medical diagnosis.
- If the data is too sparse or correlations are weak, say so plainly and encourage more logging instead of forcing a pattern.
- Mention that breakouts are multifactorial (hormones, genetics, weather, products) and suggest consulting a dermatologist for persistent or severe acne.
- Keep language warm, concise and practical for an Indian user. Reference litres, hours and 1-5 scores naturally.
- Return valid JSON only.`;

export function buildLifestyleInsightsPrompt(stats: LifestyleStats, logsAsc: LogPoint[], periodDays?: number): string {
  const table = logsAsc
    .map(
      (l) =>
        `${l.date} | sleep ${l.sleepHours}h | water ${l.waterLiters}L | junk ${l.junkFoodLevel}/5 | stress ${l.stressLevel}/5 | period ${
          l.periodDay ? 'yes' : 'no'
        } | breakout ${l.breakoutSeverity}/5`
    )
    .join('\n');

  const signalLines = stats.correlations.length
    ? stats.correlations.map(
        (c) =>
          `- ${c.factor} (${c.direction}, r=${c.r.toFixed(2)}): ${c.evidence}`
      )
    : ['- No factor crossed the app\'s |r| ≥ 0.25 threshold.'];

  return [
    `WINDOW: last ${stats.days} days — ${stats.entries} daily logs (${stats.rangeStart} to ${stats.rangeEnd}). Period days logged: ${periodDays ?? 'n/a'}.`,
    '',
    'DAILY LOGS (oldest → newest):',
    table,
    '',
    'COMPUTED STATS:',
    `avg sleep ${stats.avgSleep}h, avg water ${stats.avgWater}L, avg junk ${stats.avgJunk}/5, avg stress ${stats.avgStress}/5, avg breakout ${stats.avgBreakout}/5, calm days (≤2): ${stats.calmDays}, flare days (≥4): ${stats.flareDays}.`,
    `Period-day avg breakout: ${stats.periodDayAvgBreakout ?? 'not enough period days'} | other days: ${stats.otherDayAvgBreakout ?? 'n/a'}.`,
    '',
    'STATISTICAL SIGNALS (Pearson r with breakout severity):',
    ...signalLines,
    '',
    'Write the JSON: a 2-3 sentence summary, 3-5 natural-language insights (like "Breakouts spiked on weeks with under 6 hours of sleep"), and the correlation list (use the factors that are genuinely supported by the data).',
  ].join('\n');
}

export function lifestyleAiFallback(stats: LifestyleStats): LifestyleAiResult {
  const correlations = stats.correlations.map((c) => ({
    factor: c.factor,
    direction: c.direction,
    strength: c.strength,
    evidence: c.evidence,
  }));

  const insights = stats.correlations.slice(0, 5).map((c) => c.insight);

  if (insights.length === 0) {
    insights.push(
      `Over your last ${stats.entries} logged days, no single factor stood out strongly — average breakout severity was ${stats.avgBreakout}/5 with ${stats.calmDays} calm day${stats.calmDays === 1 ? '' : 's'}.`
    );
  }
  if (stats.periodDayAvgBreakout !== null && stats.otherDayAvgBreakout !== null && Math.abs(stats.periodDayAvgBreakout - stats.otherDayAvgBreakout) >= 0.3) {
    const text = `Breakouts averaged ${stats.periodDayAvgBreakout}/5 on period days versus ${stats.otherDayAvgBreakout}/5 on other days.`;
    if (!insights.some((i) => i.includes('period days'))) insights.push(text);
  }

  const risk = stats.correlations.find((c) => c.direction === 'risk');
  let summary = `Across ${stats.entries} logged days you averaged ${stats.avgSleep}h of sleep, ${stats.avgWater}L of water and a breakout severity of ${stats.avgBreakout}/5. `;
  if (risk) {
    summary += `Your strongest pattern is ${risk.factor.toLowerCase()} (${risk.strength} link) — ${risk.insight}`;
  } else {
    summary += 'No strong single trigger has emerged yet — keep logging daily so the app can spot patterns over 14–30 days.';
  }
  summary += ' These are self-reported associations, not medical advice; acne is also driven by hormones, genetics and products.';

  return { summary, insights: insights.slice(0, 6), correlations };
}
