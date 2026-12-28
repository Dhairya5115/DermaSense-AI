/**
 * DermaSense AI seed script — `npm run seed` (from /server)
 * Wipes the app collections and inserts:
 *  • 30+ realistic Indian-market products across <₹300 / <₹500 / <₹1000 tiers
 *  • 25 ingredient conflict rules
 *  • Demo accounts: demo@dermasense.in / Demo@1234 and admin@dermasense.in / Admin@1234
 *  • 26 sample users with scans across Indian cities + ages (for admin analytics)
 *  • 21 days of lifestyle logs for the demo user (sleep/water vs breakout pattern)
 *  • Community questions with AI answers and replies
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { DailyLog } from './models/DailyLog.js';
import { IngredientConflict } from './models/IngredientConflict.js';
import { MoleLog } from './models/MoleLog.js';
import { Product, PRODUCT_CATEGORIES } from './models/Product.js';
import { Question } from './models/Question.js';
import { Scan } from './models/Scan.js';
import { describeToneFromHex } from './prompts/faceAnalysis.js';
import { User, type SkinType } from './models/User.js';
import { CONFLICT_SEED } from './services/conflictEngine.js';
import { questionAnswerFallback } from './prompts/questionAnswer.js';

/* ------------------------------------------------------------------ */
/*  Deterministic pseudo-random helpers                                */
/* ------------------------------------------------------------------ */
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
const rng = makeRng(20261228);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const rand = (min: number, max: number) => min + rng() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));
const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)));
const daysAgo = (days: number, hour = 10) => {
  const d = new Date();
  d.setUTCHours(hour, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
};
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/* ------------------------------------------------------------------ */
/*  Products (prices are indicative Indian market MRPs, in INR)        */
/* ------------------------------------------------------------------ */
type SeedProduct = {
  name: string;
  brand: string;
  priceINR: number;
  category: (typeof PRODUCT_CATEGORIES)[number];
  targetSkinTypes: SkinType[];
  keyIngredients: string[];
  whyItWorks: string;
  concerns: string[];
  imageUrl?: string;
};

const PRODUCTS: SeedProduct[] = [
  // ---------- Under ₹300 ----------
  { name: 'Minimalist 10% Niacinamide Face Serum', brand: 'Minimalist', priceINR: 299, category: 'Serum', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Niacinamide 10%', 'Zinc PCA'], whyItWorks: 'A lightweight water-based serum that regulates excess sebum, visibly tightens pores and fades post-acne marks over 6–8 weeks.', concerns: ['acne', 'oiliness', 'pores', 'dark spots', 'marks'] },
  { name: 'Minimalist 2% Salicylic Acid Face Serum', brand: 'Minimalist', priceINR: 299, category: 'Serum', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Salicylic Acid 2%', 'Zinc PCA'], whyItWorks: 'Oil-soluble salicylic acid dissolves sebum inside pores, clearing blackheads and calming inflamed pimples without stripping the skin.', concerns: ['acne', 'blackheads', 'oiliness', 'pores', 'bumps'] },
  { name: 'Minimalist Hyaluronic Acid 2% + Vitamin B5 Serum', brand: 'Minimalist', priceINR: 299, category: 'Serum', targetSkinTypes: ['dry', 'normal', 'combination', 'sensitive'], keyIngredients: ['Hyaluronic Acid 2%', 'Panthenol'], whyItWorks: 'Two humectants draw moisture into the upper layers and plump dehydration lines; the fragrance-free formula suits sensitive, barrier-compromised skin.', concerns: ['dryness', 'dehydration', 'plump', 'sensitive'] },
  { name: 'The Derma Co 10% Vitamin C Face Serum', brand: 'The Derma Co', priceINR: 299, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['Vitamin C 10%', 'Hyaluronic Acid'], whyItWorks: 'An affordable antioxidant serum that brightens dull skin, fades tan and supports collagen; best used in the morning under sunscreen.', concerns: ['dullness', 'pigmentation', 'tanning', 'dark spots', 'glow'] },
  { name: 'Plum Green Tea Pore Cleansing Face Wash', brand: 'Plum', priceINR: 245, category: 'Cleanser', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Green Tea Extract', 'Glycolic Acid 0.5%'], whyItWorks: 'Green tea antioxidants calm oiliness while a touch of glycolic acid gently clears dead cells and keeps pores from looking clogged.', concerns: ['oiliness', 'acne', 'pores', 'blackheads'] },
  { name: 'Mamaearth Tea Tree Face Wash', brand: 'Mamaearth', priceINR: 249, category: 'Cleanser', targetSkinTypes: ['oily', 'combination', 'sensitive'], keyIngredients: ['Tea Tree Oil', 'Salicylic Acid 0.5%'], whyItWorks: 'Tea tree oil brings natural antibacterial action while salicylic acid clears surface oil — a budget pick for mild breakouts.', concerns: ['acne', 'oiliness', 'bumps'] },
  { name: 'Cetaphil Gentle Skin Cleanser', brand: 'Cetaphil', priceINR: 299, category: 'Cleanser', targetSkinTypes: ['dry', 'sensitive', 'normal'], keyIngredients: ['Glycerin', 'Niacinamide', 'Panthenol'], whyItWorks: 'A soap-free, fragrance-free lotion cleanser that cleans without stripping, making it ideal for dry, tight or reactive skin.', concerns: ['dryness', 'sensitive', 'irritation'] },
  { name: 'Cetaphil Moisturising Cream', brand: 'Cetaphil', priceINR: 299, category: 'Moisturizer', targetSkinTypes: ['dry', 'sensitive', 'normal'], keyIngredients: ['Glycerin', 'Ceramides', 'Shea Butter'], whyItWorks: 'A rich, fragrance-free cream that repairs a tight, flaky barrier and locks in moisture for hours — ideal for dry or reactive skin.', concerns: ['dryness', 'sensitivity', 'irritation', 'flakiness'] },
  { name: "Pond's Super Light Gel Moisturiser", brand: "Pond's", priceINR: 199, category: 'Moisturizer', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Hyaluronic Acid', 'Glycerin', 'Vitamin E'], whyItWorks: 'A non-greasy water-gel that hydrates without adding shine and sits comfortably under sunscreen and makeup.', concerns: ['dehydration', 'oiliness', 'dullness'] },
  { name: 'Lakme Sun Expert Ultra Matte SPF 50 PA+++', brand: 'Lakme', priceINR: 295, category: 'Sunscreen', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Broad-Spectrum UV Filters', 'Niacinamide'], whyItWorks: 'Matte-finish SPF 50 with PA+++ protection at a drugstore price — helps prevent tanning and keeps midday shine under control.', concerns: ['tanning', 'pigmentation', 'oiliness'] },
  { name: 'Mamaearth Ubtan Natural Glow Sunscreen SPF 50', brand: 'Mamaearth', priceINR: 299, category: 'Sunscreen', targetSkinTypes: ['dry', 'normal', 'combination'], keyIngredients: ['SPF 50 UV Filters', 'Turmeric Extract', 'Niacinamide'], whyItWorks: 'A creamy SPF 50 that protects against UVA/UVB while turmeric and niacinamide help keep skin looking even and radiant.', concerns: ['tanning', 'dullness', 'dryness'] },
  { name: 'Bombay Shaving Company Charcoal Face Wash', brand: 'Bombay Shaving Company', priceINR: 249, category: 'Cleanser', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Activated Charcoal', 'Tea Tree Oil'], whyItWorks: 'Activated charcoal draws out oil and pollution from pores, making it a good evening cleanse for city-dwelling oily skin.', concerns: ['oiliness', 'pollution', 'acne'] },

  // ---------- Under ₹500 ----------
  { name: 'Plum 10% Niacinamide Face Serum', brand: 'Plum', priceINR: 499, category: 'Serum', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Niacinamide 10%', 'Zinc PCA', 'Hyaluronic Acid'], whyItWorks: 'A gentle 10% niacinamide serum with zinc that reduces oil in the T-zone, blurs pores and fades acne marks without drying out cheeks.', concerns: ['oiliness', 'acne', 'pores', 'dark spots'] },
  { name: 'The Derma Co 1% Hyaluronic Sunscreen Aqua Gel SPF 50 PA++++', brand: 'The Derma Co', priceINR: 399, category: 'Sunscreen', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Hyaluronic Acid', 'SPF 50 PA++++ UV Filters'], whyItWorks: 'An ultra-light aqua gel sunscreen that disappears into oily skin with zero white cast and sits well under reapplications.', concerns: ['tanning', 'dehydration', 'pigmentation'] },
  { name: 'Deconstruct Lightweight Gel Sunscreen SPF 55 PA++++', brand: 'Deconstruct', priceINR: 399, category: 'Sunscreen', targetSkinTypes: ['oily', 'combination', 'sensitive'], keyIngredients: ['SPF 55 PA++++ UV Filters', 'Niacinamide', 'Ceramides'], whyItWorks: 'High SPF 55 PA++++ protection in a fragrance-free gel that suits acne-prone and sensitive skin without clogging pores.', concerns: ['tanning', 'acne', 'sensitive', 'pigmentation'] },
  { name: 'Dot & Key Vitamin C + E Super Bright Sunscreen SPF 50', brand: 'Dot & Key', priceINR: 395, category: 'Sunscreen', targetSkinTypes: ['normal', 'combination', 'dry'], keyIngredients: ['Vitamin C', 'Vitamin E', 'SPF 50 UV Filters'], whyItWorks: 'A dewy sunscreen with Vitamin C and E that fights free-radical damage while leaving normal-to-dry skin hydrated and glowing.', concerns: ['dullness', 'tanning', 'pigmentation'] },
  { name: 'The Derma Co 0.3% Retinol Face Serum', brand: 'The Derma Co', priceINR: 449, category: 'Serum', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Retinol 0.3%', 'Hyaluronic Acid'], whyItWorks: 'A starter retinol concentration that speeds up cell renewal to soften fine lines, fade marks and refine texture — use only at night, 2–3 times a week.', concerns: ['acne', 'dark spots', 'ageing', 'texture', 'fine lines'] },
  { name: 'Minimalist 10% Azelaic Acid Face Serum', brand: 'Minimalist', priceINR: 499, category: 'Serum', targetSkinTypes: ['oily', 'combination', 'sensitive'], keyIngredients: ['Azelaic Acid 10%'], whyItWorks: 'Azelaic acid calms redness and inflammation, unclogs pores and fades post-acne marks — a multi-tasker for acne-prone and sensitive skin.', concerns: ['acne', 'redness', 'dark spots', 'sensitive', 'rosacea'] },
  { name: 'Minimalist Lightweight Sunscreen SPF 50 PA++++', brand: 'Minimalist', priceINR: 399, category: 'Sunscreen', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['SPF 50 PA++++ UV Filters', 'Vitamin E'], whyItWorks: 'A no-nonsense broad-spectrum sunscreen with a weightless lotion texture that leaves no white cast and layers well under makeup.', concerns: ['tanning', 'pigmentation'] },
  { name: "Re'equil Oil Control Face Wash", brand: "Re'equil", priceINR: 325, category: 'Cleanser', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Salicylic Acid 1%', 'Tea Tree Oil'], whyItWorks: 'A soap-free foaming gel that clears excess oil and sweat without stripping, making it handy for humid Indian summers.', concerns: ['oiliness', 'acne', 'pores'] },
  { name: "Re'equil Ceramide & Hyaluronic Acid Moisturiser", brand: "Re'equil", priceINR: 425, category: 'Moisturizer', targetSkinTypes: ['dry', 'sensitive', 'normal'], keyIngredients: ['Ceramides', 'Hyaluronic Acid'], whyItWorks: 'Ceramides rebuild a compromised barrier while hyaluronic acid draws in water, making it excellent for dry, flaky or post-active skin.', concerns: ['dryness', 'sensitive', 'flakiness', 'dehydration'] },
  { name: 'Plum Green Tea Oil-Free Moisturizer', brand: 'Plum', priceINR: 390, category: 'Moisturizer', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Green Tea Extract', 'Glycerin'], whyItWorks: 'A lightweight gel-cream with green tea antioxidants that hydrates oily skin without any greasy finish.', concerns: ['oiliness', 'dehydration', 'dullness'] },
  { name: 'Deconstruct Brightening Serum 2% Alpha Arbutin + 5% Niacinamide', brand: 'Deconstruct', priceINR: 399, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['Alpha Arbutin 2%', 'Niacinamide 5%'], whyItWorks: 'Alpha arbutin and niacinamide team up to fade dark spots, melasma and post-acne marks gently and steadily.', concerns: ['dark spots', 'pigmentation', 'dullness', 'uneven tone'] },
  { name: 'Minimalist Salicylic Acid + LHA 2% Cleanser', brand: 'Minimalist', priceINR: 329, category: 'Cleanser', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['Salicylic Acid 2%', 'LHA'], whyItWorks: 'A clarifying daily cleanser with salicylic acid and a gentler LHA that keeps pores clear and reduces blackheads over time.', concerns: ['acne', 'blackheads', 'oiliness', 'pores'] },
  { name: 'Foxtale Dewy Skin Moisturizer', brand: 'Foxtale', priceINR: 499, category: 'Moisturizer', targetSkinTypes: ['dry', 'normal', 'combination'], keyIngredients: ['Ceramides', 'Squalane', 'Hyaluronic Acid'], whyItWorks: 'A cushiony gel-cream with ceramides, squalane and hyaluronic acid that plumps dry skin and leaves a healthy dewy finish.', concerns: ['dryness', 'dullness', 'dehydration'] },
  { name: 'Aqualogica Glow+ Dewy Sunscreen SPF 50 PA++++', brand: 'Aqualogica', priceINR: 499, category: 'Sunscreen', targetSkinTypes: ['dry', 'normal', 'combination'], keyIngredients: ['SPF 50 PA++++ UV Filters', 'Hyaluronic Acid', 'Vitamin C'], whyItWorks: 'A dewy-finish sunscreen infused with hydration and Vitamin C for a fresh glow while protecting from UVA/UVB.', concerns: ['tanning', 'dullness', 'dryness'] },
  { name: 'Mamaearth Tea Tree Anti-Dandruff Shampoo', brand: 'Mamaearth', priceINR: 349, category: 'Hair & Beard', targetSkinTypes: ['oily', 'combination', 'normal', 'dry', 'sensitive'], keyIngredients: ['Tea Tree Oil', 'Neem'], whyItWorks: 'A gentle anti-dandruff shampoo with tea tree and neem that soothes an itchy, flaky scalp without over-drying hair.', concerns: ['dandruff', 'itchy scalp', 'flakiness'] },
  { name: 'Beardo Beard Growth Oil', brand: 'Beardo', priceINR: 349, category: 'Hair & Beard', targetSkinTypes: ['dry', 'normal', 'combination'], keyIngredients: ['Jojoba Oil', 'Almond Oil', 'Vitamin E'], whyItWorks: 'A lightweight beard oil that softens coarse facial hair, tames flakiness underneath and reduces beard itch.', concerns: ['beard dryness', 'flakiness', 'beard care'] },

  // ---------- Under ₹1000 ----------
  { name: 'Minimalist Granactive Retinoid 2% Face Serum', brand: 'Minimalist', priceINR: 699, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['Granactive Retinoid 2%', 'Vitamin E'], whyItWorks: 'A next-gen retinoid complex that improves texture, fine lines and breakouts with noticeably less irritation than pure retinol.', concerns: ['ageing', 'acne', 'texture', 'dark spots', 'fine lines'] },
  { name: 'Minimalist 10% Vitamin C + E + Ferulic Face Serum', brand: 'Minimalist', priceINR: 649, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['Vitamin C 10%', 'Vitamin E', 'Ferulic Acid'], whyItWorks: 'A stabilised antioxidant trio that brightens tan, boosts collagen and shields skin from pollution-induced dullness.', concerns: ['dullness', 'pigmentation', 'tanning', 'ageing', 'glow'] },
  { name: 'Dot & Key Vitamin C + E Super Bright Face Serum', brand: 'Dot & Key', priceINR: 575, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'dry'], keyIngredients: ['Vitamin C', 'Vitamin E', 'Hyaluronic Acid'], whyItWorks: 'A gentle brightening serum with hydration for normal-to-dry skin that wants glow without dryness.', concerns: ['dullness', 'dark spots', 'dryness'] },
  { name: 'Dot & Key Barrier Repair Ceramide + Hyaluronic Moisturizer', brand: 'Dot & Key', priceINR: 595, category: 'Moisturizer', targetSkinTypes: ['dry', 'sensitive', 'normal'], keyIngredients: ['Ceramides', 'Hyaluronic Acid'], whyItWorks: "A barrier-repair moisturiser for dry, sensitive skin that calms tightness and strengthens the skin's defence over time.", concerns: ['dryness', 'sensitive', 'flakiness', 'irritation'] },
  { name: 'Neutrogena Hydro Boost Water Gel', brand: 'Neutrogena', priceINR: 799, category: 'Moisturizer', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Hyaluronic Acid', 'Glycerin'], whyItWorks: 'The classic oil-free water gel that delivers a burst of hydration and leaves oily or combination skin fresh and non-greasy.', concerns: ['dehydration', 'oiliness', 'dullness'] },
  { name: 'Sebamed Clear Face Care Gel', brand: 'Sebamed', priceINR: 649, category: 'Moisturizer', targetSkinTypes: ['oily', 'sensitive', 'combination'], keyIngredients: ['Hyaluronic Acid', 'Panthenol'], whyItWorks: 'A fragrance-free, oil-free gel for acne-prone and sensitive skin that hydrates without clogging pores.', concerns: ['acne', 'sensitive', 'oiliness', 'dehydration'] },
  { name: "Re'equil Ultra Matte Dry Touch Sunscreen Gel SPF 50 PA++++", brand: "Re'equil", priceINR: 695, category: 'Sunscreen', targetSkinTypes: ['oily', 'combination'], keyIngredients: ['SPF 50 PA++++ UV Filters', 'Vitamin E'], whyItWorks: 'A dry-touch matte sunscreen gel made for oily and acne-prone skin that controls shine and protects against tanning.', concerns: ['tanning', 'oiliness', 'acne', 'pigmentation'] },
  { name: 'Minimalist AHA BHA PHA Peeling Solution', brand: 'Minimalist', priceINR: 599, category: 'Treatment', targetSkinTypes: ['oily', 'combination', 'normal'], keyIngredients: ['Glycolic Acid', 'Lactic Acid', 'Salicylic Acid', 'Gluconolactone'], whyItWorks: 'A weekly 10-minute exfoliating treatment that unclogs pores, fades marks and smooths rough texture — for experienced acid users only.', concerns: ['acne', 'dullness', 'texture', 'dark spots', 'blackheads'] },
  { name: 'Foxtale 0.3% Retinol Night Serum', brand: 'Foxtale', priceINR: 695, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['Retinol 0.3%', 'Ceramides'], whyItWorks: 'Encapsulated retinol with soothing ceramides for beginners wanting smoother texture and fewer breakouts with minimal peeling.', concerns: ['ageing', 'acne', 'texture', 'dark spots', 'fine lines'] },
  { name: 'Plum 15% Vitamin C Face Serum', brand: 'Plum', priceINR: 699, category: 'Serum', targetSkinTypes: ['normal', 'combination', 'oily'], keyIngredients: ['Vitamin C 15%', 'Vitamin E'], whyItWorks: 'A potent 15% Vitamin C serum for experienced users that visibly brightens dull skin and evens out pigmentation.', concerns: ['dullness', 'pigmentation', 'dark spots', 'tanning'] },
  { name: 'Bioderma Atoderm Intensive Baume', brand: 'Bioderma', priceINR: 899, category: 'Moisturizer', targetSkinTypes: ['dry', 'sensitive'], keyIngredients: ['Glycerin', 'Shea Butter', 'Ceramides'], whyItWorks: 'A nourishing balm for very dry, sensitive skin that soothes tightness and repairs the lipid barrier.', concerns: ['dryness', 'sensitive', 'flakiness', 'irritation'] },
];

/* ------------------------------------------------------------------ */
/*  Helpers for sample users / scans                                   */
/* ------------------------------------------------------------------ */
const CITY_POOL = ['Mumbai', 'Delhi', 'Bengaluru', 'Ahmedabad', 'Surat', 'Pune', 'Chennai', 'Kolkata', 'Jaipur', 'Hyderabad', 'Indore', 'Lucknow', 'Vadodara', 'Rajkot', 'Chandigarh'];
const FIRST_NAMES = ['Ananya', 'Rohan', 'Ishita', 'Karan', 'Meera', 'Aditya', 'Sneha', 'Dev', 'Kavya', 'Arjun', 'Riya', 'Vivaan', 'Pooja', 'Nikhil', 'Tanvi', 'Yash', 'Neha', 'Harsh', 'Diya', 'Manav', 'Nisha', 'Rahul', 'Aisha', 'Siddharth', 'Aarohi', 'Kunal'];
const SKIN_POOL: SkinType[] = ['oily', 'oily', 'combination', 'combination', 'dry', 'dry', 'normal', 'sensitive'];
const HAIR_OPTIONS = ['Straight, medium density', 'Wavy, medium density', 'Curly, thick density', 'Straight, fine density', 'Wavy, fine density'];
const TONES = ['#F2D3BC', '#E7BC9D', '#D8A47C', '#C68B6B', '#AE7253', '#93603F', '#7A4C33'];

const SKIN_PROFILES: Record<SkinType, { oil: number; dry: number; acne: number }> = {
  oily: { oil: 66, dry: 22, acne: 50 },
  dry: { oil: 22, dry: 64, acne: 26 },
  combination: { oil: 50, dry: 42, acne: 42 },
  normal: { oil: 34, dry: 28, acne: 24 },
  sensitive: { oil: 36, dry: 48, acne: 34 },
};

function makeZones(skinType: SkinType, severityShift = 0) {
  const p = SKIN_PROFILES[skinType];
  const zone = (oilMod: number, dryMod: number, acneMod: number) => {
    let oil = p.oil + oilMod + rand(-8, 8);
    let dry = p.dry + dryMod + rand(-7, 7);
    let acne = p.acne + acneMod + rand(-8, 8) + severityShift;
    if (skinType === 'combination') {
      if (oilMod > 0) { oil += 10; dry -= 10; }
      else { oil -= 8; dry += 8; }
    }
    oil = clamp(oil, 5, 95);
    dry = clamp(dry, 5, 95);
    acne = clamp(acne, 2, 92);
    const notes =
      acne >= 48 && oil >= 50
        ? 'Visible congestion and shine — a salicylic acid cleanser and oil-free moisturiser would help.'
        : dry >= 50
          ? 'Slightly tight and flaky — hydrating layers and a ceramide moisturiser will restore comfort.'
          : oil >= 50
            ? 'Mild shine through the day; a light gel moisturiser should keep it balanced.'
            : 'Fairly balanced texture. Keep protecting it with daily sunscreen.';
    return { oiliness: oil, dryness: dry, acneScore: acne, notes };
  };
  const zones = {
    forehead: zone(8, -4, 4),
    nose: zone(14, -8, 10),
    cheeks: zone(-8, 6, -4),
    chin: zone(4, -2, 10),
  };
  const avgOil = (zones.forehead.oiliness + zones.nose.oiliness + zones.cheeks.oiliness + zones.chin.oiliness) / 4;
  const avgDry = (zones.forehead.dryness + zones.nose.dryness + zones.cheeks.dryness + zones.chin.dryness) / 4;
  const maxAcne = Math.max(zones.forehead.acneScore, zones.nose.acneScore, zones.cheeks.acneScore, zones.chin.acneScore);
  const overallScore = clamp(100 - (avgOil * 0.25 + avgDry * 0.25 + maxAcne * 0.5), 35, 92);
  const topConcerns: string[] = [];
  if (avgOil >= 46) topConcerns.push('Excess oil & shine');
  if (maxAcne >= 42) topConcerns.push('Active breakouts & congestion');
  else if (maxAcne >= 30) topConcerns.push('Mild bumps & post-acne marks');
  if (avgDry >= 42) topConcerns.push('Dryness & dehydration');
  if (!topConcerns.length) topConcerns.push('Maintenance & sun protection');
  return { zones, overallScore, topConcerns };
}

function makeScanDoc(userId: mongoose.Types.ObjectId, skinType: SkinType, createdAt: Date, severityShift = 0, hex = '#C68B6B') {
  const { zones, overallScore, topConcerns } = makeZones(skinType, severityShift);
  const tone = describeToneFromHex(hex);
  return {
    userId,
    imageUrl: '/demo-scan.svg',
    zones,
    hairBeard: {
      hairType: pick(HAIR_OPTIONS),
      dandruffRisk: clamp(rand(18, 58)),
      beardPatchiness: clamp(rand(10, 46)),
      tips: [
        'Wash hair 2–3 times a week with a gentle sulfate-free shampoo and rinse well after workouts.',
        'In hard-water cities, do a final rinse with filtered water to reduce mineral build-up.',
        'Keep hair oils and pomades away from the hairline and jawline to avoid product acne.',
      ],
    },
    skinTone: tone,
    summary: `Your scan shows ${topConcerns.slice(0, 2).join(' and ').toLowerCase()}. The T-zone is ${
      skinType === 'oily' || skinType === 'combination' ? 'shinier' : 'relatively balanced'
    } compared with the cheeks. With a consistent routine, expect calmer, more even-looking skin over 4–6 weeks.`,
    topConcerns,
    recommendations: [
      'Cleanse twice daily with a gentle, non-stripping face wash.',
      'Use a lightweight moisturiser suited to your skin type every morning and night.',
      'Apply broad-spectrum SPF 30–50 every morning and reapply if outdoors.',
      'Log sleep, water, stress and breakouts daily in your Acne Diary to spot triggers.',
    ],
    overallScore,
    aiSource: 'heuristic' as const,
    createdAt,
    updatedAt: createdAt,
  };
}

/* ------------------------------------------------------------------ */
/*  Main seed                                                          */
/* ------------------------------------------------------------------ */
async function seed() {
  await connectDB();
  console.log('🧹 Clearing existing DermaSense data...');
  await Promise.all([
    User.deleteMany({}),
    Scan.deleteMany({}),
    DailyLog.deleteMany({}),
    Product.deleteMany({}),
    IngredientConflict.deleteMany({}),
    Question.deleteMany({}),
    MoleLog.deleteMany({}),
  ]);

  // --- Products & conflicts ---
  const products = await Product.insertMany(PRODUCTS);
  const conflicts = await IngredientConflict.insertMany(CONFLICT_SEED);
  console.log(`🛍️  Seeded ${products.length} products & ${conflicts.length} ingredient conflicts`);

  // --- Accounts ---
  const demoHash = await bcrypt.hash('Demo@1234', 10);
  const adminHash = await bcrypt.hash('Admin@1234', 10);
  await User.insertMany([
    {
      name: 'Priya Sharma', email: 'demo@dermasense.in', passwordHash: demoHash, role: 'user',
      city: 'Ahmedabad', age: 24, skinType: 'combination', createdAt: daysAgo(45), updatedAt: daysAgo(45),
    },
  ]);
  await User.insertMany([
    {
      name: 'Aarav Mehta', email: 'admin@dermasense.in', passwordHash: adminHash, role: 'admin',
      city: 'Mumbai', age: 31, skinType: 'combination', createdAt: daysAgo(60), updatedAt: daysAgo(60),
    },
  ]);
  const demo = await User.findOne({ email: 'demo@dermasense.in' });
  const admin = await User.findOne({ email: 'admin@dermasense.in' });
  if (!demo || !admin) throw new Error('Account creation failed');

  // --- Sample users for analytics ---
  const sampleUsers = await User.insertMany(
    FIRST_NAMES.map((first, i) => {
      const city = CITY_POOL[i % CITY_POOL.length];
      const age = [17, 19, 21, 23, 24, 26, 27, 29, 31, 33, 34, 36, 38, 41, 44, 47, 22, 25, 28, 30, 32, 35, 39, 18, 20, 42][i];
      const skinType = SKIN_POOL[i % SKIN_POOL.length];
      return {
        name: `${first} ${['Patel', 'Shah', 'Iyer', 'Reddy', 'Nair', 'Kulkarni', 'Joshi', 'Bansal', 'Chopra', 'Pillai', 'Rao', 'Verma', 'Soni', 'Kapoor', 'Das', 'Khan', 'Mehta', 'Tiwari', 'Gill', 'Shetty', 'Mishra', 'Bhatt', 'Yadav', 'Saxena', 'Desai', 'Menon'][i]}`,
        email: `member${i + 1}@demo.dermasense.in`,
        passwordHash: demoHash,
        role: 'user' as const,
        city,
        age,
        skinType,
        createdAt: daysAgo(randInt(3, 50), randInt(6, 22)),
        updatedAt: daysAgo(2),
      };
    })
  );
  console.log(`👥 Seeded ${sampleUsers.length + 2} users (incl. demo + admin)`);

  // --- Scans for sample users (1–3 each) ---
  const sampleScans: ReturnType<typeof makeScanDoc>[] = [];
  sampleUsers.forEach((user, idx) => {
    const count = 1 + (idx % 3);
    for (let s = 0; s < count; s += 1) {
      const created = daysAgo(Math.max(0, Math.min(40, randInt(0, 40))) - s * 0, randInt(7, 21));
      created.setUTCDate(created.getUTCDate() - s * 9);
      const scan = makeScanDoc(user._id as mongoose.Types.ObjectId, user.skinType as SkinType, created, s * 3, TONES[(idx + s) % TONES.length]);
      sampleScans.push(scan);
    }
  });
  // Demo user's scans: baseline 20 days ago (worse) + latest 2 days ago (improved)
  const demoTone = '#C68B6B';
  const demoBaseline = makeScanDoc(demo._id as mongoose.Types.ObjectId, 'combination', daysAgo(20, 12), 12, demoTone);
  const demoLatest = makeScanDoc(demo._id as mongoose.Types.ObjectId, 'combination', daysAgo(2, 12), -6, demoTone);
  await Scan.insertMany([...sampleScans, demoBaseline, demoLatest]);
  console.log(`🔬 Seeded ${sampleScans.length + 2} scans`);

  // --- 21 days of lifestyle logs for the demo user ---
  const logDocs: Array<Record<string, unknown>> = [];
  for (let i = 0; i < 21; i += 1) {
    const d = daysAgo(20 - i, 0);
    const dow = d.getUTCDay(); // 0 Sun … 5 Fri, 6 Sat
    const weekend = dow === 5 || dow === 6 || dow === 0;
    const sleepyDay = i % 9 === 4 || (i === 16 && dow === 2);
    const lowWaterDay = i % 7 === 3;
    const periodDay = i >= 2 && i <= 5;
    const sleep = sleepyDay ? rand(5.2, 5.8) : weekend ? rand(6.6, 7.6) : rand(7.0, 8.2);
    const water = lowWaterDay ? rand(1.6, 1.9) : weekend ? rand(1.9, 2.4) : rand(2.4, 3.1);
    const junk = weekend ? randInt(4, 5) : lowWaterDay ? 4 : randInt(1, 3);
    const stress = i % 8 === 5 || i % 8 === 6 ? randInt(4, 5) : junk >= 4 ? 3 : randInt(2, 3);
    let breakout = 1.4 + (sleep < 6 ? 1.4 : 0) + (water < 2 ? 0.8 : 0) + (junk >= 4 ? 0.8 : 0) + (stress >= 4 ? 0.5 : 0) + (periodDay ? 0.8 : 0) + rand(0, 0.35);
    const breakoutSeverity = Math.max(1, Math.min(5, Math.round(breakout)));
    logDocs.push({
      userId: demo._id,
      date: d,
      waterLiters: Math.round(water * 10) / 10,
      sleepHours: Math.round(sleep * 10) / 10,
      junkFoodLevel: junk,
      stressLevel: stress,
      periodDay,
      newProductUsed: i === 11 ? 'Minimalist 2% Salicylic Acid Serum' : i === 17 ? 'The Derma Co 0.3% Retinol Serum' : '',
      breakoutSeverity,
      createdAt: d,
      updatedAt: d,
    });
  }
  await DailyLog.insertMany(logDocs);
  console.log(`📔 Seeded ${logDocs.length} daily logs for demo@dermasense.in`);

  // --- Demo mole tracker history: one baseline + one steady follow-up of the same spot ---
  const moleBaseline = await MoleLog.create({
    userId: demo._id,
    bodyLocation: 'Left shoulder',
    imageUrl: '/demo-mole.svg',
    estimatedDiameterMm: 4,
    physicalAreaMm2: 12.57,
    notes: 'First photo — a mole I have had for years, checking it in daylight.',
    metrics: { detected: true, areaPercent: 2.4, equivalentDiameterPx: 44, borderIrregularity: 22, asymmetry: 14, circularity: 0.86, confidence: 89 },
    comparison: {
      previousId: null,
      areaChangePct: null,
      irregularityDelta: null,
      alertLevel: 'baseline',
      message: 'Baseline saved for Left shoulder. Future photos of this spot will be compared against it.',
    },
    aiSummary:
      'This first photo is saved as the baseline for your left shoulder spot. In the frame, the mole covers about 2.4% of the image, with a fairly even border (irregularity 22/100) and low asymmetry (14/100). Nothing here is a diagnosis — compare with a fresh photo in 4–6 weeks under the same light, and see a dermatologist sooner if you notice it growing, changing colour, itching or bleeding.',
    aiSource: 'heuristic',
    createdAt: daysAgo(24, 10),
    updatedAt: daysAgo(24, 10),
  });
  await MoleLog.create({
    userId: demo._id,
    bodyLocation: 'Left shoulder',
    imageUrl: '/demo-mole.svg',
    estimatedDiameterMm: 4,
    physicalAreaMm2: 12.57,
    notes: 'Follow-up ~3 weeks later, same window light.',
    metrics: { detected: true, areaPercent: 2.5, equivalentDiameterPx: 45, borderIrregularity: 21, asymmetry: 13, circularity: 0.87, confidence: 91 },
    comparison: {
      previousId: moleBaseline._id,
      areaChangePct: 4.2,
      irregularityDelta: -1,
      alertLevel: 'none',
      message: 'No meaningful change since your last photo (relative area +4.2%, border irregularity -1 pts). Keep checking monthly in consistent lighting.',
    },
    aiSummary:
      'Compared with your previous photo, this spot looks steady: relative area moved +4.2% (within normal variation from lighting and distance), border irregularity eased slightly, and symmetry is unchanged. No action is needed beyond your usual monthly photo check — and a dermatologist visit if you ever notice rapid growth, colour change, itching or bleeding. This is a screening observation, not a medical diagnosis.',
    aiSource: 'heuristic',
    createdAt: daysAgo(3, 10),
    updatedAt: daysAgo(3, 10),
  });
  console.log('🔎 Seeded 2 mole tracker logs for demo@dermasense.in');

  // --- Community questions ---
  const qas: Array<{ title: string; body: string; replies: Array<{ alias: string; body: string }> }> = [
    {
      title: 'Salicylic acid serum is making my skin purge — should I stop?',
      body: 'I started a 2% salicylic acid serum 10 days ago for blackheads. I am getting a few small whiteheads on my chin and forehead. Is this normal or is the product breaking me out?',
      replies: [
        { alias: 'CalmFern#2041', body: 'Mild purging for 2–4 weeks is common when you start an acid. If it is only small bumps in the areas you usually break out, keep going slowly (2–3 nights a week). If it is itchy, burning or spreading, stop and see a doctor.' },
        { alias: 'BrightLeaf#8812', body: 'Use it on alternate nights and keep a simple moisturiser + sunscreen. That helped me a lot.' },
      ],
    },
    {
      title: 'Best affordable sunscreen under ₹500 for oily, acne-prone skin?',
      body: 'I live in Chennai and my face gets very shiny by noon. Looking for a sunscreen under 500 that does not feel greasy or leave a white cast.',
      replies: [
        { alias: 'DewyMuse#3310', body: 'Try the Derma Co aqua gel or Deconstruct gel sunscreen — both are lightweight and sit well under the humid weather.' },
      ],
    },
    {
      title: 'Can I use Vitamin C and Retinol together to fade dark spots faster?',
      body: 'I have post-acne marks and want them gone quickly. I have a 10% Vitamin C serum and a 0.3% retinol serum. Can I layer them at night?',
      replies: [
        { alias: 'SereneBloom#5290', body: 'Use Vitamin C in the morning and retinol at night. Layering them together usually causes irritation, and you must wear sunscreen every morning.' },
      ],
    },
    {
      title: 'Dry flaky patches around nose and cheeks — is it dandruff or dryness?',
      body: 'Every winter I get flaky skin around my nose and cheeks. Regular moisturiser helps for a few hours and then it is dry again. Any suggestions?',
      replies: [],
    },
    {
      title: 'Does drinking water really reduce pimples?',
      body: 'My friends say drinking 3 litres of water daily will clear acne. Is there any real evidence or is it a myth?',
      replies: [
        { alias: 'FreshDrop#1188', body: 'Hydration helps overall skin comfort and barrier function, but it does not replace a good routine. It is a helpful habit, not a cure for acne.' },
      ],
    },
    {
      title: 'Beard patches on one side — anyone else deal with this?',
      body: 'I am 26 and my beard does not connect on the left cheek. It has been like this for 2 years. Are there oils that help or should I see a doctor?',
      replies: [
        { alias: 'GentleMoon#7745', body: 'Oils mostly condition hair rather than grow new follicles. If the patch is recent or increasing, better to consult a dermatologist once.' },
      ],
    },
  ];
  const questionDocs = qas.map((qa, i) => {
    const author = i === 0 ? demo : sampleUsers[i % sampleUsers.length];
    const created = daysAgo(randInt(1, 14), randInt(8, 20));
    return {
      userId: author._id,
      anonymousAlias: ['GlowSeeker', 'DewyLeaf', 'CalmBloom', 'BrightPetal', 'SereneStar', 'LotusMuse'][i] + '#' + randInt(1000, 9999),
      title: qa.title,
      body: qa.body,
      aiAnswer: questionAnswerFallback(qa.title, qa.body).answer,
      aiSource: 'heuristic' as const,
      communityReplies: qa.replies.map((r, ri) => ({ alias: r.alias, body: r.body, createdAt: new Date(created.getTime() + (ri + 1) * 45 * 60 * 1000) })),
      createdAt: created,
      updatedAt: created,
    };
  });
  await Question.insertMany(questionDocs);
  console.log(`💬 Seeded ${questionDocs.length} community questions`);

  console.log('\n✅ Seed complete!');
  console.log('   Demo user : demo@dermasense.in  / Demo@1234');
  console.log('   Admin user: admin@dermasense.in / Admin@1234');
  console.log('   Prices are indicative Indian market MRPs.\n');
}

seed()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
