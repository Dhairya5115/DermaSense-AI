/**
 * Deterministic skincare routine conflict engine.
 * Canonicalises free-text ingredient / product names into ingredient tokens,
 * matches them against the IngredientConflict ruleset, and builds an AM/PM schedule.
 * No AI or database access in this file — it is also reused by the seed script and prompts.
 */

export const INGREDIENT_ALIASES: Record<string, string[]> = {
  retinol: [
    'retinol',
    'retinoid',
    'retinoids',
    'tretinoin',
    'retinal',
    'retinaldehyde',
    'retinyl',
    'encapsulated retinol',
    'granactive retinoid',
    'hydroxypinacolone retinoate',
  ],
  adapalene: ['adapalene', 'differin'],
  vitamin_c: [
    'vitamin c',
    'vit c',
    'ascorbic acid',
    'l-ascorbic acid',
    'ethyl ascorbic acid',
    '3-o-ethyl ascorbic acid',
    'sodium ascorbyl phosphate',
    'ascorbyl glucoside',
    'ascorbyl tetraisopalmitate',
    'thd ascorbate',
    'vitamin c derivative',
    'vitamin c derivatives',
  ],
  aha: [
    'aha',
    'ahas',
    'glycolic acid',
    'glycolic',
    'lactic acid',
    'lactic',
    'mandelic acid',
    'mandelic',
    'alpha hydroxy acid',
    'alpha-hydroxy acid',
    'fruit acid',
  ],
  bha: [
    'bha',
    'bhas',
    'salicylic acid',
    'salicylic',
    'beta hydroxy acid',
    'betaine salicylate',
    'lha',
    'capryloyl salicylic acid',
  ],
  benzoyl_peroxide: ['benzoyl peroxide', 'bpo'],
  copper_peptides: ['copper peptides', 'copper peptide', 'copper tripeptide', 'ghk-cu', 'ghk cu'],
  azelaic_acid: ['azelaic acid', 'azelaic'],
  niacinamide: ['niacinamide', 'vitamin b3'],
  pha: ['pha', 'phas', 'polyhydroxy acid', 'gluconolactone', 'lactobionic acid'],
  scrub: ['scrub', 'face scrub', 'physical exfoliant', 'physical exfoliation', 'walnut scrub', 'exfoliating scrub'],
  clay_mask: ['clay mask', 'bentonite', 'kaolin', 'multani mitti', "fuller's earth", 'fullers earth'],
  tea_tree: ['tea tree', 'tea tree oil', 'melaleuca'],
  sulfur: ['sulfur', 'sulphur'],
  hyaluronic_acid: ['hyaluronic acid', 'hyaluronate', 'sodium hyaluronate', 'hyaluronic'],
  ceramides: ['ceramide', 'ceramides'],
  sunscreen: ['sunscreen', 'spf', 'sunblock', 'uv filters', 'pa++++', 'pa+++'],
  panthenol: ['panthenol', 'vitamin b5', 'provitamin b5'],
  glycerin: ['glycerin', 'glycerine'],
  zinc_pca: ['zinc pca'],
  peptides: ['peptides', 'matrixyl', 'palmitoyl tripeptide'],
  kojic_acid: ['kojic acid', 'kojic'],
  alpha_arbutin: ['alpha arbutin', 'arbutin'],
};

export const INGREDIENT_LABELS: Record<string, string> = {
  retinol: 'Retinol / Retinoids',
  adapalene: 'Adapalene',
  vitamin_c: 'Vitamin C',
  aha: 'AHA (Glycolic / Lactic Acid)',
  bha: 'BHA (Salicylic Acid)',
  benzoyl_peroxide: 'Benzoyl Peroxide',
  copper_peptides: 'Copper Peptides',
  azelaic_acid: 'Azelaic Acid',
  niacinamide: 'Niacinamide',
  pha: 'PHA (Gluconolactone / Lactobionic Acid)',
  scrub: 'Physical Scrub',
  clay_mask: 'Clay Mask',
  tea_tree: 'Tea Tree Oil',
  sulfur: 'Sulfur',
  hyaluronic_acid: 'Hyaluronic Acid',
  ceramides: 'Ceramides',
  sunscreen: 'Sunscreen',
  panthenol: 'Panthenol (Vitamin B5)',
  glycerin: 'Glycerin',
  zinc_pca: 'Zinc PCA',
  peptides: 'Peptides',
  kojic_acid: 'Kojic Acid',
  alpha_arbutin: 'Alpha Arbutin',
};

export const CANONICAL_LABEL_TO_KEY: Record<string, string> = Object.fromEntries(
  Object.entries(INGREDIENT_LABELS).map(([key, label]) => [label.toLowerCase(), key])
);

/** Display names used in the seeded IngredientConflict collection. */
export const RULE_DISPLAY_NAMES: Record<string, string> = {
  retinol: 'Retinol',
  adapalene: 'Adapalene',
  vitamin_c: 'Vitamin C',
  aha: 'AHA (Glycolic / Lactic Acid)',
  bha: 'BHA (Salicylic Acid)',
  benzoyl_peroxide: 'Benzoyl Peroxide',
  copper_peptides: 'Copper Peptides',
  azelaic_acid: 'Azelaic Acid',
  niacinamide: 'Niacinamide',
  pha: 'PHA',
  scrub: 'Physical Scrub',
  clay_mask: 'Clay Mask',
  tea_tree: 'Tea Tree Oil',
  sulfur: 'Sulfur',
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ALIAS_MATCHERS: Array<{ key: string; regex: RegExp; aliasLength: number }> = Object.entries(INGREDIENT_ALIASES)
  .flatMap(([key, aliases]) =>
    aliases.map((alias) => ({
      key,
      aliasLength: alias.length,
      regex: new RegExp(`(?:^|[^a-z0-9])${escapeRegex(alias.toLowerCase())}(?=$|[^a-z0-9])`, 'i'),
    }))
  )
  .sort((a, b) => b.aliasLength - a.aliasLength);

/** Extract canonical ingredient tokens mentioned in free text. */
export function extractTokens(text: string): string[] {
  const found = new Set<string>();
  for (const matcher of ALIAS_MATCHERS) {
    if (matcher.regex.test(text)) found.add(matcher.key);
  }
  return [...found];
}

export function canonicalKey(name: string): string | null {
  const tokens = extractTokens(name);
  return tokens[0] ?? null;
}

export type RoutineItem = {
  /** What the user typed. */
  input: string;
  /** Display label (matched product name, or the user's text). */
  label: string;
  /** Canonical ingredient tokens found in this item. */
  tokens: string[];
  matchedProduct?: string;
};

export type RuleLike = {
  ingredientA: string;
  ingredientB: string;
  severity: 'high' | 'medium';
  reason: string;
  recommendation: string;
};

export type EngineConflict = {
  ingredientA: string;
  ingredientB: string;
  severity: 'high' | 'medium';
  reason: string;
  recommendation: string;
  itemA: string;
  itemB: string;
};

export type RoutineSchedule = {
  am: string[];
  pm: string[];
  avoid: string[];
  notes: string[];
};

const PM_ONLY = new Set(['retinol', 'adapalene', 'aha', 'bha', 'pha', 'copper_peptides', 'scrub', 'clay_mask', 'tea_tree', 'sulfur']);
const AM_ONLY = new Set(['vitamin_c', 'sunscreen']);

export function checkRoutine(items: RoutineItem[], rules: RuleLike[]): {
  conflicts: EngineConflict[];
  schedule: RoutineSchedule;
} {
  const canonicalRules = rules
    .map((rule) => {
      const a = CANONICAL_LABEL_TO_KEY[rule.ingredientA.trim().toLowerCase()] ?? canonicalKey(rule.ingredientA);
      const b = CANONICAL_LABEL_TO_KEY[rule.ingredientB.trim().toLowerCase()] ?? canonicalKey(rule.ingredientB);
      return a && b ? { ...rule, keyA: a, keyB: b } : null;
    })
    .filter((r): r is RuleLike & { keyA: string; keyB: string } => r !== null);

  const conflicts: EngineConflict[] = [];
  const seenRuleKeys = new Set<string>();
  const seenPairKeys = new Set<string>();

  for (const rule of canonicalRules) {
    // Two items conflict when one supplies ingredient A and a *different* item supplies ingredient B.
    const suppliersA = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.tokens.includes(rule.keyA));
    const suppliersB = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.tokens.includes(rule.keyB));

    const ruleKey = [rule.keyA, rule.keyB].sort().join('|');
    if (seenRuleKeys.has(ruleKey)) continue;

    const pair = suppliersA.flatMap((a) => suppliersB.filter((b) => b.index !== a.index).map((b) => ({ a, b })))[0];
    if (!pair) continue;

    // The same two products should only raise one warning (the most severe one).
    const pairKey = [pair.a.index, pair.b.index].sort().join('|');
    if (seenPairKeys.has(pairKey)) continue;

    seenRuleKeys.add(ruleKey);
    seenPairKeys.add(pairKey);
    conflicts.push({
      ingredientA: rule.ingredientA,
      ingredientB: rule.ingredientB,
      severity: rule.severity,
      reason: rule.reason,
      recommendation: rule.recommendation,
      itemA: pair.a.item.label,
      itemB: pair.b.item.label,
    });
  }

  conflicts.sort((x, y) => (x.severity === y.severity ? 0 : x.severity === 'high' ? -1 : 1));

  const am: string[] = [];
  const pm: string[] = [];
  const avoid: string[] = [];
  const notes: string[] = [];

  for (const item of items) {
    const hasPmOnly = item.tokens.some((t) => PM_ONLY.has(t));
    const hasAmOnly = item.tokens.some((t) => AM_ONLY.has(t));
    if (hasPmOnly && !hasAmOnly) {
      pm.push(item.label);
    } else if (hasAmOnly && !hasPmOnly) {
      am.push(item.label);
    } else if (hasPmOnly && hasAmOnly) {
      am.push(item.label);
      pm.push(item.label);
      notes.push(`"${item.label}" combines AM and PM actives — consider separating them into different products/times.`);
    } else {
      am.push(item.label);
      pm.push(item.label);
    }
  }

  if (!am.some((label) => /sunscreen|spf/i.test(label))) {
    am.push('Sunscreen SPF 30–50+ (essential every morning)');
  }
  if (!pm.some((label) => /moisturi|ceramide|cream|lotion|gel/i.test(label))) {
    notes.push('Seal every PM routine with a gentle, fragrance-free moisturiser to protect your barrier.');
  }
  if (pm.some((label) => /retinol|retinoid|adapalene|aha|glycolic|lactic|salicylic|peel/i.test(label))) {
    notes.push('Introduce strong actives slowly — 2–3 nights a week — and never skip morning sunscreen.');
  }
  for (const conflict of conflicts) {
    avoid.push(`${conflict.itemA} + ${conflict.itemB} (${conflict.ingredientA} × ${conflict.ingredientB})`);
  }

  return { conflicts, schedule: { am, pm, avoid, notes } };
}

/** Seed data for the IngredientConflict collection (25 realistic rules). */
export const CONFLICT_SEED: Array<{
  ingredientA: string;
  ingredientB: string;
  severity: 'high' | 'medium';
  reason: string;
  recommendation: string;
}> = [
  {
    ingredientA: 'Retinol',
    ingredientB: 'Vitamin C',
    severity: 'high',
    reason: 'Both are potent actives with very different pH needs. Layering them in the same routine elevates irritation and can destabilise Vitamin C.',
    recommendation: 'Use Vitamin C in the morning (with sunscreen) and Retinol at night. Never layer them together.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'AHA (Glycolic / Lactic Acid)',
    severity: 'high',
    reason: 'Exfoliating acids and retinoids both speed up cell turnover. Together they cause over-exfoliation, redness, peeling and a damaged barrier.',
    recommendation: 'Alternate nights — e.g. AHA on Monday/Wednesday, Retinol on Tuesday/Thursday — and keep non-active nights for barrier repair.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'BHA (Salicylic Acid)',
    severity: 'high',
    reason: 'Retinol + BHA is a classic over-exfoliation combination leading to dryness, stinging and sensitivity.',
    recommendation: 'Use a salicylic acid cleanser in the morning and Retinol at night, or alternate nights. Watch for tightness or peeling.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'Benzoyl Peroxide',
    severity: 'high',
    reason: 'Benzoyl peroxide oxidises and deactivates Retinol, while the combination is harsh and drying for most skin types.',
    recommendation: 'Use Benzoyl Peroxide as a morning spot treatment only, and apply Retinol at night on alternate days.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'Adapalene',
    severity: 'high',
    reason: 'Adapalene is itself a retinoid. Using two retinoids together multiplies irritation without adding benefit.',
    recommendation: 'Pick only one retinoid. If you are switching from Retinol to Adapalene, leave a 2–3 day gap between them.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'Physical Scrub',
    severity: 'medium',
    reason: 'Retinol thins the top layer of skin while a scrub adds mechanical friction, easily causing micro-tears and redness.',
    recommendation: 'Skip face scrubs while using Retinol. Use a gentle AHA or simply a soft cleansing balm instead.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'Clay Mask',
    severity: 'medium',
    reason: 'Clay masks draw out oil and water. Combined with Retinol, they can over-dry the skin and trigger flaking.',
    recommendation: 'Use clay masks at most once a week, on a night you skip Retinol, and moisturise generously afterwards.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'Tea Tree Oil',
    severity: 'medium',
    reason: 'Essential-oil actives and retinoids together increase the chance of stinging, redness and sensitivity.',
    recommendation: 'Keep tea tree oil for occasional spot-dabbing in the morning; apply Retinol only at night.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'Sulfur',
    severity: 'medium',
    reason: 'Sulfur is drying and mildly exfoliating; paired with Retinol it commonly causes peeling and tightness.',
    recommendation: 'Use sulfur treatments only as short-contact spot treatments in the morning, never layered with night-time Retinol.',
  },
  {
    ingredientA: 'Retinol',
    ingredientB: 'PHA',
    severity: 'medium',
    reason: 'PHAs are gentler acids, but still exfoliate. Same-night use with Retinol can irritate sensitised skin.',
    recommendation: 'If you love both, use a PHA toner in the morning and Retinol at night — or alternate evenings.',
  },
  {
    ingredientA: 'Adapalene',
    ingredientB: 'AHA (Glycolic / Lactic Acid)',
    severity: 'high',
    reason: 'Adapalene already remodels the skin barrier. Adding an AHA in the same routine leads to pronounced peeling and burning.',
    recommendation: 'Stop AHA while starting Adapalene, or alternate nights only after your skin is fully retinised (4–6 weeks).',
  },
  {
    ingredientA: 'Adapalene',
    ingredientB: 'BHA (Salicylic Acid)',
    severity: 'high',
    reason: 'Two exfoliating actives at once strip the barrier and make Adapalene purging much worse.',
    recommendation: 'Use a gentle cleanser in the morning and Adapalene at night. Keep salicylic acid for occasional spot care only.',
  },
  {
    ingredientA: 'Adapalene',
    ingredientB: 'Benzoyl Peroxide',
    severity: 'medium',
    reason: 'They are effective together only in a formulated prescription gel; layering separate OTC products often causes irritation and dryness.',
    recommendation: 'Use Benzoyl Peroxide in the morning and Adapalene at night unless a dermatologist prescribes a fixed combination.',
  },
  {
    ingredientA: 'Adapalene',
    ingredientB: 'Vitamin C',
    severity: 'high',
    reason: 'Adapalene makes skin sensitive, and Vitamin C at low pH can sting and destabilise on retinised skin.',
    recommendation: 'During the first 4–6 weeks of Adapalene keep mornings gentle (moisturiser + sunscreen) and reintroduce Vitamin C only once your skin has adjusted.',
  },
  {
    ingredientA: 'AHA (Glycolic / Lactic Acid)',
    ingredientB: 'BHA (Salicylic Acid)',
    severity: 'medium',
    reason: 'Layering separate AHA and BHA products in one go can over-exfoliate, especially on dry or sensitive skin.',
    recommendation: 'Alternate them across evenings (AHA one night, BHA the next) or use a single well-formulated AHA+BHA product.',
  },
  {
    ingredientA: 'AHA (Glycolic / Lactic Acid)',
    ingredientB: 'Vitamin C',
    severity: 'medium',
    reason: 'Both require low pH to work, and stacking them raises the risk of stinging and irritation — Vitamin C can also oxidise faster.',
    recommendation: 'Use Vitamin C in the morning and AHA at night, with sunscreen every morning.',
  },
  {
    ingredientA: 'AHA (Glycolic / Lactic Acid)',
    ingredientB: 'Copper Peptides',
    severity: 'medium',
    reason: 'Acidic exfoliants can destabilise copper peptides, reducing their skin-repair benefit.',
    recommendation: 'Apply copper peptides in the morning (or on off-nights) and keep AHAs for separate evenings.',
  },
  {
    ingredientA: 'AHA (Glycolic / Lactic Acid)',
    ingredientB: 'Azelaic Acid',
    severity: 'medium',
    reason: 'Azelaic acid can sting on freshly exfoliated skin; together they may cause tingling and redness.',
    recommendation: 'Use azelaic acid in the morning and AHA at night, or buffer with moisturiser before azelaic acid.',
  },
  {
    ingredientA: 'AHA (Glycolic / Lactic Acid)',
    ingredientB: 'Niacinamide',
    severity: 'medium',
    reason: 'Niacinamide is usually calming, but with a high-strength AHA (above 10%) in the same layer it can cause flushing and itching.',
    recommendation: 'Keep the low-pH AHA on clean skin, wait 10 minutes, then moisturise. Use niacinamide in the morning or on non-AHA nights.',
  },
  {
    ingredientA: 'BHA (Salicylic Acid)',
    ingredientB: 'Benzoyl Peroxide',
    severity: 'medium',
    reason: 'Both are anti-acne actives and together can leave skin dry, flaky and red, with little added benefit.',
    recommendation: 'Use benzoyl peroxide as a morning spot treatment and salicylic acid in the evening, or alternate days.',
  },
  {
    ingredientA: 'BHA (Salicylic Acid)',
    ingredientB: 'Azelaic Acid',
    severity: 'medium',
    reason: 'Both can tingle and that can add up to irritation — especially when first starting azelaic acid.',
    recommendation: 'Use azelaic acid in the morning and salicylic acid at night, or introduce them on separate evenings.',
  },
  {
    ingredientA: 'BHA (Salicylic Acid)',
    ingredientB: 'Copper Peptides',
    severity: 'medium',
    reason: 'Salicylic acid’s low pH may break down copper peptide complexes.',
    recommendation: 'Apply copper peptides on non-BHA mornings/evenings; wait 15 minutes after any acid if you must layer them.',
  },
  {
    ingredientA: 'Vitamin C',
    ingredientB: 'Benzoyl Peroxide',
    severity: 'medium',
    reason: 'Benzoyl peroxide is a strong oxidiser and can oxidise Vitamin C on contact, turning it orange and making it ineffective.',
    recommendation: 'Use Vitamin C in the morning and Benzoyl Peroxide at night — or use a Vitamin C derivative if you need BPO in the morning.',
  },
  {
    ingredientA: 'Vitamin C',
    ingredientB: 'Copper Peptides',
    severity: 'medium',
    reason: 'The low pH of pure Vitamin C can degrade copper peptides, and their ideal pH ranges oppose each other.',
    recommendation: 'Use Vitamin C in the morning and copper peptides at night (alternate with retinoids if you use them).',
  },
  {
    ingredientA: 'Benzoyl Peroxide',
    ingredientB: 'Sulfur',
    severity: 'medium',
    reason: 'Both are drying and can be excessively harsh together, leading to peeling and redness.',
    recommendation: 'Choose one anti-acne active at a time and pair it with a gentle moisturiser; alternate days if you need both.',
  },
];
