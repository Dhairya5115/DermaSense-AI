/** Pure statistics helpers for the Lifestyle & Acne Diary. */

export type LogPoint = {
  date: string; // YYYY-MM-DD
  waterLiters: number;
  sleepHours: number;
  junkFoodLevel: number; // 1-5
  stressLevel: number; // 1-5
  periodDay: boolean;
  breakoutSeverity: number; // 1-5
};

export type CorrelationStrength = 'strong' | 'moderate' | 'emerging';
export type CorrelationDirection = 'risk' | 'protective';

export type EngineCorrelation = {
  factor: string;
  direction: CorrelationDirection;
  strength: CorrelationStrength;
  evidence: string;
  insight: string;
  r: number;
};

export type LifestyleStats = {
  entries: number;
  days: number;
  rangeStart: string | null;
  rangeEnd: string | null;
  avgSleep: number;
  avgWater: number;
  avgJunk: number;
  avgStress: number;
  avgBreakout: number;
  calmDays: number;
  flareDays: number;
  periodDayAvgBreakout: number | null;
  otherDayAvgBreakout: number | null;
  correlations: EngineCorrelation[];
};

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

export function pearson(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  const mx = mean(xs.slice(0, n));
  const my = mean(ys.slice(0, n));
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : num / den;
}

const r2 = (n: number) => Math.round(n * 10) / 10;
const r1 = (n: number) => Math.round(n * 100) / 100;

function strengthOf(r: number): CorrelationStrength | null {
  const a = Math.abs(r);
  if (a >= 0.6) return 'strong';
  if (a >= 0.4) return 'moderate';
  if (a >= 0.25) return 'emerging';
  return null;
}

function signal(
  logs: LogPoint[],
  opts: {
    factor: string;
    pick: (log: LogPoint) => number;
    /** Items that belong to the "risk" bucket (e.g. under 6h sleep). */
    riskWhen: (value: number) => boolean;
    riskLabel: string;
    otherLabel: string;
    /** For protective factors like sleep/water, higher value = lower risk. */
    protectiveWhenHigh: boolean;
  }
): EngineCorrelation | null {
  const r = pearson(logs.map(opts.pick), logs.map((l) => l.breakoutSeverity));
  const strength = strengthOf(r);
  if (!strength) return null;

  const risk = logs.filter((l) => opts.riskWhen(opts.pick(l)));
  const other = logs.filter((l) => !opts.riskWhen(opts.pick(l)));
  const riskAvg = mean(risk.map((l) => l.breakoutSeverity));
  const otherAvg = mean(other.map((l) => l.breakoutSeverity));

  const direction: CorrelationDirection =
    opts.protectiveWhenHigh ? (r < 0 ? 'risk' : 'protective') : r > 0 ? 'risk' : 'protective';

  let evidence: string;
  let insight: string;

  if (risk.length > 0 && other.length > 0) {
    evidence = `${opts.riskLabel}: avg breakout ${r2(riskAvg)}/5 across ${risk.length} day${risk.length === 1 ? '' : 's'} vs ${r2(otherAvg)}/5 across ${other.length} day${other.length === 1 ? '' : 's'} (${opts.otherLabel}). Correlation r = ${r1(r)}.`;
    if (riskAvg > otherAvg + 0.2) {
      insight = `Breakouts were more severe ${opts.riskLabel.replace(/^On /, 'on ')} — average ${r2(riskAvg)}/5 versus ${r2(otherAvg)}/5 ${opts.otherLabel}.`;
    } else if (otherAvg > riskAvg + 0.2) {
      insight = `Interestingly, ${opts.otherLabel} lined up with higher breakout severity (${r2(otherAvg)}/5 vs ${r2(riskAvg)}/5) — keep logging to see if the pattern holds.`;
    } else {
      insight = `Your breakout severity trends with ${opts.factor.toLowerCase()} (r = ${r1(r)}), though the average difference is small (${r2(riskAvg)}/5 vs ${r2(otherAvg)}/5). Keep logging a few more days.`;
    }
  } else {
    evidence = `Correlation r = ${r1(r)} across ${logs.length} days.`;
    insight = `Your breakout severity trends with ${opts.factor.toLowerCase()} (r = ${r1(r)}) — log a few more days to confirm the pattern.`;
  }

  return { factor: opts.factor, direction, strength, evidence, insight, r };
}

export function computeLifestyleStats(logsAsc: LogPoint[], days: number): LifestyleStats {
  const base: LifestyleStats = {
    entries: logsAsc.length,
    days,
    rangeStart: logsAsc[0]?.date ?? null,
    rangeEnd: logsAsc[logsAsc.length - 1]?.date ?? null,
    avgSleep: 0,
    avgWater: 0,
    avgJunk: 0,
    avgStress: 0,
    avgBreakout: 0,
    calmDays: 0,
    flareDays: 0,
    periodDayAvgBreakout: null,
    otherDayAvgBreakout: null,
    correlations: [],
  };

  if (logsAsc.length === 0) return base;

  const breakouts = logsAsc.map((l) => l.breakoutSeverity);
  base.avgSleep = r2(mean(logsAsc.map((l) => l.sleepHours)));
  base.avgWater = r2(mean(logsAsc.map((l) => l.waterLiters)));
  base.avgJunk = r2(mean(logsAsc.map((l) => l.junkFoodLevel)));
  base.avgStress = r2(mean(logsAsc.map((l) => l.stressLevel)));
  base.avgBreakout = r2(mean(breakouts));
  base.calmDays = logsAsc.filter((l) => l.breakoutSeverity <= 2).length;
  base.flareDays = logsAsc.filter((l) => l.breakoutSeverity >= 4).length;

  const periodDays = logsAsc.filter((l) => l.periodDay);
  const otherDays = logsAsc.filter((l) => !l.periodDay);
  if (periodDays.length >= 2 && otherDays.length >= 2) {
    base.periodDayAvgBreakout = r2(mean(periodDays.map((l) => l.breakoutSeverity)));
    base.otherDayAvgBreakout = r2(mean(otherDays.map((l) => l.breakoutSeverity)));
  }

  if (logsAsc.length < 3) return base;

  const correlations = [
    signal(logsAsc, {
      factor: 'Sleep',
      pick: (l) => l.sleepHours,
      riskWhen: (v) => v < 6,
      riskLabel: 'On nights with under 6 hours of sleep',
      otherLabel: 'on 6+ hour nights',
      protectiveWhenHigh: true,
    }),
    signal(logsAsc, {
      factor: 'Hydration',
      pick: (l) => l.waterLiters,
      riskWhen: (v) => v < 2,
      riskLabel: 'On days with under 2 litres of water',
      otherLabel: 'on 2L+ days',
      protectiveWhenHigh: true,
    }),
    signal(logsAsc, {
      factor: 'Junk food',
      pick: (l) => l.junkFoodLevel,
      riskWhen: (v) => v >= 4,
      riskLabel: 'On high junk-food days (4–5/5)',
      otherLabel: 'on low junk-food days (1–3/5)',
      protectiveWhenHigh: false,
    }),
    signal(logsAsc, {
      factor: 'Stress',
      pick: (l) => l.stressLevel,
      riskWhen: (v) => v >= 4,
      riskLabel: 'On high-stress days (4–5/5)',
      otherLabel: 'on calmer days (1–3/5)',
      protectiveWhenHigh: false,
    }),
  ].filter((c): c is EngineCorrelation => c !== null);

  if (base.periodDayAvgBreakout !== null && base.otherDayAvgBreakout !== null) {
    const delta = base.periodDayAvgBreakout - base.otherDayAvgBreakout;
    if (Math.abs(delta) >= 0.3) {
      correlations.push({
        factor: 'Period cycle',
        direction: delta > 0 ? 'risk' : 'protective',
        strength: Math.abs(delta) >= 1 ? 'moderate' : 'emerging',
        evidence: `Period days averaged ${base.periodDayAvgBreakout}/5 breakouts vs ${base.otherDayAvgBreakout}/5 on other days.`,
        insight:
          delta > 0
            ? `Breakouts tended to flare on period days (${base.periodDayAvgBreakout}/5 vs ${base.otherDayAvgBreakout}/5) — a common hormonal pattern.`
            : `Period days were not linked to worse breakouts for you (${base.periodDayAvgBreakout}/5 vs ${base.otherDayAvgBreakout}/5).`,
        r: 0,
      });
    }
  }

  correlations.sort((a, b) => Math.abs(b.r) - Math.abs(a.r) || (a.strength === b.strength ? 0 : a.strength === 'strong' ? -1 : 1));
  base.correlations = correlations;
  return base;
}
