import { Type } from '@google/genai';
import { z } from 'zod';

export const questionAnswerSchema = z.object({
  answer: z.string().min(30).max(1800),
});

export type QuestionAnswerResult = z.infer<typeof questionAnswerSchema>;

export const questionAnswerGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description:
        'A warm, practical answer of about 120-200 words in plain text with short paragraphs. Include 2-4 actionable steps and a one-line reminder to consult a dermatologist for persistent or severe symptoms.',
    },
  },
  required: ['answer'],
  propertyOrdering: ['answer'],
};

export const QUESTION_ANSWER_SYSTEM = `You are "DermaSense AI", the always-on community helper for an Indian skincare Q&A forum.
A user has posted an anonymous question. Write the first, instant reply.
Rules:
- Be empathetic first: acknowledge how frustrating the concern can feel.
- Answer in simple, friendly English (use Indian context: humidity, pollution, hard water, affordable OTC products like gentle cleanser, salicylic acid, niacinamide, sunscreen).
- Give 2-4 practical steps or ingredients to look for. Do not name prescription medicines or dosages.
- Never claim to diagnose or cure. Mention that persistent, painful, spreading or severe symptoms need a dermatologist.
- Keep it under 200 words. Plain text with line breaks, no markdown headings, no lists with special symbols other than simple bullets "•" or numbers.
- Return valid JSON only.`;

export function buildQuestionAnswerPrompt(title: string, body: string): string {
  return [`NEW COMMUNITY QUESTION`, `Title: ${title}`, `Details: ${body}`, '', 'Write the JSON answer object.'].join('\n');
}

type Topic = {
  keywords: RegExp;
  intro: string;
  steps: string[];
};

/**
 * Heuristic knowledge base used when Gemini is unavailable. Order matters for ties:
 * specific product / ingredient questions come before broader concerns.
 */
const TOPICS: Topic[] = [
  {
    keywords: /purg|salicylic|\bbha\b|skin.?cycle|more bumps|new whiteheads|new breakouts/i,
    intro:
      'A mild purge in the first 2–4 weeks of a new acid or retinoid is common — it is not the same as irritation or an allergic reaction, and most people do not need to stop.',
    steps: [
      'Keep going slowly: use the serum 2–3 nights a week rather than nightly, and apply moisturiser first if your skin feels tight.',
      'Purging usually shows up as small bumps where you normally break out and settles within 4–6 weeks; redness, burning, itching or spreading bumps point to irritation instead — pause the product.',
      'Keep the rest of the routine boring: gentle cleanser, lightweight moisturiser and SPF 50 every morning.',
      'Don’t squeeze or pick the bumps, and avoid adding a second active until your skin has settled.',
    ],
  },
  {
    keywords: /vitamin c|vit c|retinol|retinoid|layering|\blayer\b|\bmix\b|combine|together/i,
    intro:
      'Vitamin C and retinol are both useful actives, but they work best at different times of day. Layering them together at night usually increases irritation without fading marks faster.',
    steps: [
      'Use your Vitamin C serum in the morning, followed by moisturiser and broad-spectrum SPF 50.',
      'Apply retinol at night on dry skin, 2–3 nights a week to start, with a pea-sized amount for the whole face.',
      'Don’t layer retinol with Vitamin C, AHA/BHA or benzoyl peroxide in the same sitting — alternate nights instead.',
      'Expect 8–12 weeks for post-acne marks to fade; sunscreen every morning stops them from darkening again.',
    ],
  },
  {
    keywords: /drink\w*[^?.!]*water|water intake|hydrat|dehydrat|\d+\s*(?:l|litres?|liters?)\b/i,
    intro:
      'Hydration helps your skin feel comfortable and supports its barrier, but drinking extra water does not “flush out” acne or replace a good routine. A sensible amount is enough — more is not better.',
    steps: [
      'Drink water steadily through the day to thirst (pale-yellow urine is a simple gauge); forcing 3–4 litres will not clear pimples faster.',
      'Keep the acne routine consistent: gentle cleanser, a non-comedogenic moisturiser and SPF 30–50 every morning.',
      'For breakouts, a salicylic acid or benzoyl peroxide product used 2–3 times a week helps more than extra litres of water.',
      'Support your skin from the outside too — moisturiser on damp skin, and fewer sugary drinks rather than less plain water.',
    ],
  },
  {
    keywords: /\bsunscreen\b|\bspf\b|\bsun\b|\bsuntan\b|\btanning\b/i,
    intro:
      'A good sunscreen is the highest-return product in any routine — it protects against tanning, pigmentation and early ageing, and stops acne marks from darkening.',
    steps: [
      'Pick a broad-spectrum SPF 30–50 PA+++ or higher gel or lotion that suits your skin type (gel for oily, cream for dry).',
      'Use about two finger-lengths for the face and neck every morning, 15 minutes before stepping out.',
      'Reapply every 3–4 hours outdoors, using a stick or powder sunscreen over makeup if needed.',
      'Sunscreen alone is enough for most people; if you want extra protection, a Vitamin C serum under it boosts defence.',
    ],
  },
  {
    keywords: /\bdry(?:ness)?\b|flaky|\btight\b|dehydrat|\brough\b/i,
    intro:
      'Dry, tight-feeling skin usually points to a stressed skin barrier — the fix is hydration plus barrier-friendly moisturising rather than stronger products.',
    steps: [
      'Switch to a creamy, fragrance-free cleanser and use lukewarm (not hot) water.',
      'Apply hyaluronic acid or glycerin on damp skin, then seal it with a ceramide or squalane moisturiser while skin is still slightly moist.',
      'Avoid foaming washes, alcohol-based toners and daily exfoliation while your barrier recovers.',
      'In air-conditioned rooms or dry winter weather, a thin layer of moisturiser at night or a humidifier helps a lot.',
    ],
  },
  {
    keywords: /dandruff|\bbeard\b|flak|itchy scalp|hair fall|hairfall|hair loss|\bscalp\b/i,
    intro:
      'Scalp flaking and hair or beard concerns are often manageable once the scalp is treated like skin, but sudden hair loss or patchy beard loss deserves a proper check-up.',
    steps: [
      'Use an anti-dandruff shampoo (zinc pyrithione or ketoconazole) twice a week, massaging it onto the scalp and leaving it for 3–5 minutes.',
      'Avoid scratching or oiling heavily before washing — oil feeds the yeast that causes dandruff.',
      'For beard patches or sudden hair fall, don’t self-medicate with minoxidil; see a dermatologist to rule out nutritional deficiencies or alopecia.',
      'Wash pillowcases regularly and rinse hair well after workouts.',
    ],
  },
  {
    keywords: /\bdark spots?\b|pigment|melasma|\btan\b|uneven|hyperpigment|\bmarks?\b|dull/i,
    intro: 'Uneven tone and dark spots respond best to patience, sun protection and a couple of well-chosen brightening actives.',
    steps: [
      'Sunscreen SPF 50 every morning (and reapply if outdoors) is non-negotiable — pigment returns quickly with sun exposure.',
      'Use a 10% niacinamide serum in the morning or a 5–10% Vitamin C serum to brighten and fade marks gradually.',
      'Add azelaic acid (10%) or alpha arbutin at night for stubborn post-acne marks, introducing one product at a time.',
      'Don’t over-exfoliate: once or twice a week is plenty, and stop if you feel stinging or peeling.',
    ],
  },
  {
    keywords: /sensitive|redness|rash|burn|allerg|irritat|rosacea/i,
    intro:
      'Sensitive, reactive skin needs a stripped-back routine, and it is worth patch-testing every new product on your inner arm or jawline for 2–3 days first.',
    steps: [
      'Use a fragrance-free, gentle cleanser and a plain ceramide moisturiser only for the next 2 weeks.',
      'Pause all actives (retinol, Vitamin C, AHA/BHA, scrubs) until the redness, burning or rash settles.',
      'Wear mineral-based sunscreen and avoid hot water, steaming and harsh physical scrubs.',
      'If the rash is spreading, painful, blistering or comes with fever, see a dermatologist promptly — that needs a proper diagnosis.',
    ],
  },
  {
    keywords: /anti.?ag|wrinkle|fine line|aging|ageing|firm/i,
    intro: 'Fine lines and early ageing respond well to daily sun protection and a slow, consistent retinoid routine.',
    steps: [
      'Sunscreen SPF 50 every morning is the single most effective anti-ageing step.',
      'Start a low-strength retinoid (0.2–0.3% retinol or 2% granactive retinoid) twice a week at night, building up to every other night.',
      'Moisturise before and after the retinoid if your skin is dry, and never mix it with AHA/BHA or Vitamin C the same night.',
      'Add a Vitamin C serum in the morning for brightness and antioxidant support.',
    ],
  },
  {
    keywords: /\boily\b|\boiliness\b|\bshiny\b|\bshine\b|\bgreasy\b|\bpores?\b|\bsebum\b/i,
    intro: 'Oily skin and visible pores are largely genetic, but the right light routine keeps shine and congestion under control without stripping skin.',
    steps: [
      'Wash with a gentle gel cleanser twice daily — over-washing actually triggers more oil production.',
      'Use a 10% niacinamide serum in the morning and a 2% salicylic acid product on alternate nights to keep pores clear.',
      'Choose oil-free, gel-based moisturiser and a matte or gel sunscreen; never skip moisturiser.',
      'Blot excess shine with paper instead of powdering or re-washing, and keep hair oils off the face.',
    ],
  },
  {
    keywords: /acne|pimple|breakout|bump|whitehead|blackhead|comedone|cyst/i,
    intro: 'Acne and breakouts are super common and very manageable with a consistent, gentle routine — it usually takes 6–8 weeks to see a clear difference.',
    steps: [
      'Use a gentle non-foaming cleanser twice a day and avoid scrubbing — scrubs and frequent face-washing make inflammation worse.',
      'Add a 2% salicylic acid serum or cleanser on alternate nights if you have blackheads and small bumps; for red, painful pimples, a benzoyl peroxide spot treatment (2.5%) on the spot only can help.',
      'Moisturise with a lightweight, non-comedogenic gel cream and wear broad-spectrum SPF 30–50 every morning so marks fade faster.',
      'Pause dairy-heavy or very sugary foods for 2–3 weeks and see whether your Acne Diary shows a link; don’t pick or squeeze pimples.',
    ],
  },
];

function countHits(re: RegExp, text: string): number {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  return (text.match(new RegExp(re.source, flags)) || []).length;
}

/** Prefer whichever topic matches the title most; only look at the body when the title is ambiguous. */
function pickTopic(title: string, body: string): Topic | undefined {
  const byTitle = TOPICS.map((t) => countHits(t.keywords, title));
  const bestTitle = Math.max(...byTitle);
  if (bestTitle > 0) return TOPICS[byTitle.indexOf(bestTitle)];

  const byBody = TOPICS.map((t) => countHits(t.keywords, body));
  const bestBody = Math.max(...byBody);
  return bestBody > 0 ? TOPICS[byBody.indexOf(bestBody)] : undefined;
}

export function questionAnswerFallback(title: string, body: string): QuestionAnswerResult {
  const topic: Topic = pickTopic(title, body) ?? {
    keywords: /.*/,
    intro: 'Thanks for sharing your question with the community — here is a simple starting point while others chime in.',
    steps: [
      'Keep your routine simple: a gentle cleanser, a barrier-friendly moisturiser and broad-spectrum SPF 30–50 every morning.',
      'Introduce only one new active ingredient at a time and patch-test it for 2–3 days before using it on your whole face.',
      'Track your skin daily in the Lifestyle & Acne Diary — sleep, water, stress and diet patterns often explain flare-ups better than any single product.',
      'If the concern is painful, spreading, or does not improve after 6–8 weeks of consistent care, book a dermatologist.',
    ],
  };

  const bullets = topic.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  const answer = [
    topic.intro,
    '',
    bullets,
    '',
    'Remember, this is general guidance and not a diagnosis — if things persist or get worse, please consult a dermatologist.',
  ].join('\n');

  return { answer };
}
