import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { IngredientConflict } from '../models/IngredientConflict.js';
import { Product } from '../models/Product.js';
import {
  ROUTINE_CHECK_SYSTEM,
  buildRoutineCheckPrompt,
  routineAdviceFallback,
  routineAdviceGeminiSchema,
  routineAdviceSchema,
} from '../prompts/routineCheck.js';
import { checkRoutine, extractTokens, type RoutineItem } from '../services/conflictEngine.js';
import { generateStructured } from '../services/gemini.js';
import { parse } from '../utils/http.js';

export const routineRouter = Router();
routineRouter.use(requireAuth);

const bodySchema = z.object({
  items: z
    .array(z.string().trim().min(1, 'Routine item cannot be empty').max(100))
    .min(1, 'Add at least one product or ingredient')
    .max(20, 'You can check up to 20 items at once'),
});

type SimpleProduct = { name: string; brand: string; keyIngredients: string[] };

function matchProduct(input: string, products: SimpleProduct[]): SimpleProduct | undefined {
  const q = input.toLowerCase().trim().replace(/\s+/g, ' ');
  if (!q) return undefined;
  const exact = products.find((p) => p.name.toLowerCase() === q);
  if (exact) return exact;

  const partial = products.filter((p) => {
    const n = p.name.toLowerCase();
    return n.includes(q) || q.includes(n);
  });
  if (partial.length) {
    return partial.sort((a, b) => Math.abs(a.name.length - q.length) - Math.abs(b.name.length - q.length))[0];
  }

  const generic = new Set(['and', 'with', 'the', 'for', 'face', 'serum', 'cream', 'gel', 'wash', 'lotion', 'the', 'plus', 'spf']);
  const words = q.split(' ').filter((w) => w.length > 2 && !generic.has(w));
  if (!words.length) return undefined;
  const wordMatches = products.filter((p) => {
    const n = p.name.toLowerCase();
    return words.every((w) => n.includes(w));
  });
  return wordMatches[0];
}

/** POST /api/routine/check — cross-check a list of products/ingredients against the conflict ruleset + AI advice. */
routineRouter.post('/check', async (req, res) => {
  const { items: rawItems } = parse(bodySchema, req.body);

  const [products, rules] = await Promise.all([
    Product.find({}, { name: 1, brand: 1, keyIngredients: 1 }).lean<SimpleProduct[]>(),
    IngredientConflict.find({}, { ingredientA: 1, ingredientB: 1, severity: 1, reason: 1, recommendation: 1 }).lean(),
  ]);

  const seen = new Set<string>();
  const items: RoutineItem[] = [];
  for (const raw of rawItems) {
    const product = matchProduct(raw, products);
    const label = product ? product.name : raw;
    const dedupeKey = label.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const tokenSource = [raw, product?.name ?? '', ...(product?.keyIngredients ?? [])].join(' | ');
    const tokens = [...new Set(extractTokens(tokenSource))];
    items.push({
      input: raw,
      label,
      tokens,
      ...(product ? { matchedProduct: `${product.brand} — ${product.name}` } : {}),
    });
  }

  const { conflicts, schedule } = checkRoutine(items, rules);

  const { data: advice, source } = await generateStructured({
    system: ROUTINE_CHECK_SYSTEM,
    prompt: buildRoutineCheckPrompt(items, conflicts, schedule),
    schema: routineAdviceGeminiSchema,
    validator: routineAdviceSchema,
    fallback: () => routineAdviceFallback(items, conflicts, schedule),
    temperature: 0.4,
  });

  res.json({
    items: items.map(({ input, label, tokens, matchedProduct }) => ({ input, label, tokens, matchedProduct: matchedProduct ?? null })),
    conflicts,
    schedule,
    advice,
    source,
    rulesChecked: rules.length,
  });
});
