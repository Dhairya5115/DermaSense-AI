import { Router } from 'express';
import { z } from 'zod';
import { Product, PRODUCT_CATEGORIES } from '../models/Product.js';
import { SKIN_TYPES } from '../models/User.js';
import { extractTokens } from '../services/conflictEngine.js';
import { parse } from '../utils/http.js';

export const productsRouter = Router();

const emptyToUndef = (v: unknown) => (v === '' || v === undefined || v === null ? undefined : v);

const recommendQuerySchema = z.object({
  skinType: z.preprocess(emptyToUndef, z.enum(SKIN_TYPES).optional()),
  maxBudget: z.preprocess(emptyToUndef, z.coerce.number().int().min(100).max(20000).optional()),
  category: z.preprocess(emptyToUndef, z.enum(PRODUCT_CATEGORIES).optional()),
  concern: z.preprocess(emptyToUndef, z.string().trim().max(80).optional()),
  limit: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).max(40).optional()),
});

type ProductLean = {
  _id: unknown;
  name: string;
  brand: string;
  priceINR: number;
  category: string;
  targetSkinTypes: string[];
  keyIngredients: string[];
  whyItWorks: string;
  concerns: string[];
  imageUrl?: string;
};

function budgetTier(price: number): string {
  if (price <= 300) return 'Under ₹300';
  if (price <= 500) return 'Under ₹500';
  if (price <= 1000) return 'Under ₹1000';
  return 'Premium';
}

function scoreProduct(
  product: ProductLean,
  skinType: string | undefined,
  concern: string | undefined,
  maxBudget: number
): { score: number; skinMatch: boolean } {
  let score = 50;
  const skinMatch = !!skinType && product.targetSkinTypes.includes(skinType);
  if (skinType) score += skinMatch ? 30 : -28;

  if (concern) {
    const concernLower = concern.toLowerCase();
    const haystack = [
      product.name,
      product.category,
      ...product.keyIngredients,
      ...product.concerns,
      product.whyItWorks,
    ]
      .join(' ')
      .toLowerCase();

    const words = concernLower.split(/[^a-z]+/).filter((w) => w.length > 2);
    let wordHits = 0;
    for (const word of new Set(words)) {
      if (haystack.includes(word) || haystack.includes(word.replace(/s$/, ''))) wordHits += 1;
    }
    score += Math.min(18, wordHits * 6);

    const productTokens = extractTokens(
      [product.name, ...product.keyIngredients, ...product.concerns, product.whyItWorks].join(' ')
    );
    const concernTokens = extractTokens(concernLower);
    for (const token of concernTokens) {
      if (productTokens.includes(token)) score += 10;
    }
  }

  // Better value for money within the chosen budget (max +8).
  if (maxBudget > 0) score += Math.max(0, Math.min(8, 8 * (1 - product.priceINR / maxBudget)));

  return { score, skinMatch };
}

function buildWhy(product: ProductLean, skinType: string | undefined, concern: string | undefined, skinMatch: boolean): string {
  let tail = '';
  if (skinType && skinMatch) {
    tail = ` Its ${product.keyIngredients.slice(0, 2).join(' + ')} formula is a strong fit for ${skinType} skin${
      concern ? `, especially for ${concern.toLowerCase()}` : ''
    }.`;
  } else if (skinType) {
    tail = ` Not specifically labelled for ${skinType} skin, but it can still support your routine if the rest of your products suit you.`;
  } else {
    tail = ` Suitable for ${product.targetSkinTypes.join(', ')} skin — add your skin type for a sharper match.`;
  }
  return `${product.whyItWorks}${tail}`;
}

/** GET /api/products/recommend?skinType=oily&maxBudget=500&category=Serum&concern=acne */
productsRouter.get('/recommend', async (req, res) => {
  const q = parse(recommendQuerySchema, req.query);
  const maxBudget = q.maxBudget ?? 1000;
  const limit = q.limit ?? 12;

  const filter: Record<string, unknown> = { priceINR: { $lte: maxBudget } };
  if (q.category) filter.category = q.category;

  const all = await Product.find(filter).lean<ProductLean[]>();
  const scored = all.map((product) => {
    const { score, skinMatch } = scoreProduct(product, q.skinType, q.concern, maxBudget);
    return { product, score, skinMatch };
  });

  const matched = scored.filter((s) => s.skinMatch);
  const pool = q.skinType && matched.length >= 3 ? matched : scored;

  pool.sort((a, b) => b.score - a.score || a.product.priceINR - b.product.priceINR);

  const recommendations = pool.slice(0, limit).map(({ product, score, skinMatch }) => ({
    ...product,
    id: String(product._id),
    budgetTier: budgetTier(product.priceINR),
    matchScore: Math.max(35, Math.min(98, Math.round(score) + 15)),
    whyThisProduct: buildWhy(product, q.skinType, q.concern, skinMatch),
  }));

  res.json({
    filters: {
      skinType: q.skinType ?? null,
      maxBudget,
      category: q.category ?? null,
      concern: q.concern ?? null,
    },
    count: recommendations.length,
    totalInBudget: all.length,
    products: recommendations,
  });
});

/** GET /api/products — full catalogue (catalogue browsing / seeding checks). */
productsRouter.get('/', async (_req, res) => {
  const products = await Product.find().sort({ category: 1, priceINR: 1 }).lean();
  res.json({ count: products.length, products: products.map((p) => ({ ...p, id: String(p._id), budgetTier: budgetTier(p.priceINR) })) });
});
