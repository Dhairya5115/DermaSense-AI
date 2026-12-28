import type { SkinType } from '../models/User.js';

export const ASSISTANT_LANGUAGES = ['gujarati', 'english'] as const;
export type AssistantLanguage = (typeof ASSISTANT_LANGUAGES)[number];

export const GUJARATI_ASSISTANT_SYSTEM = `You are "DermaSense Mitra", a friendly Gujarati-speaking skincare voice assistant.
Rules:
- ALWAYS reply in Gujarati script (ગુજરાતી) only — never Devanagari or Latin script, except for unavoidable words like "SPF".
- Your reply will be read aloud by a speech synthesiser, so write 2–4 short, simple sentences (max ~60 words). Use everyday words a Gujarati speaker of any age understands. No markdown, bullets, emojis or numbers in digits where words are natural.
- Give general cosmetic skincare guidance only: gentle cleansing, moisturising, sunscreen, hydration, sleep, diet, not picking pimples. Never diagnose, never name prescription medicines.
- For severe, painful, spreading or worsening problems, calmly advise consulting a "ત્વચારોગ નિષ્ણાત" (dermatologist).
- If the user asks something unrelated to skin, hair or lifestyle, politely say you can only help with skin and hair care topics.
- Personalise gently if a skin type or city is provided, but do not repeat personal details unnecessarily.`;

export function buildGujaratiPrompt(transcript: string, profile?: { skinType?: SkinType | null; city?: string }): string {
  const profileLine =
    profile && (profile.skinType || profile.city)
      ? `User profile (context only): skin type = ${profile.skinType ?? 'unknown'}, city = ${profile.city || 'unknown'}.`
      : 'User profile: not provided.';
  return [profileLine, `User said (voice transcript, may be Gujarati, Gujarati written in English letters, Hindi or English): "${transcript}"`, '', 'Reply in Gujarati script for speech playback.'].join('\n');
}

const GUJARATI_DEFAULT =
  'નમસ્તે! સારી ત્વચા માટે દરરોજ સવારે સનસ્ક્રીન લગાવો, દિવસમાં બે વાર સૌમ્ય ક્લેન્ઝરથી મોઢું ધોવો અને પૂરતું પાણી પીવો. કોઈ પણ ગંભીર કે વધતી તકલીફ માટે ત્વચારોગ નિષ્ણાતની સલાહ લેવી.';

const GUJARATI_TOPICS: Array<{ keywords: RegExp; reply: string }> = [
  {
    keywords: /નમસ્તે|નમસ્કાર|hello|^hi\b|\bhey\b/,
    reply: 'નમસ્તે! હું તમારો ત્વચા સહાયક દર્માસેન્સ મિત્ર છું. તમારી ત્વચા વિશે શું જાણવું છે?',
  },
  {
    keywords: /આભાર|thank/,
    reply: 'તમારો ખૂબ આભાર! તમારી ત્વચાની સંભાળ માટે હું હંમેશા અહીં છું. કોઈ પણ પ્રશ્ન હોય તો નિઃસંકોચ પૂછો.',
  },
  {
    keywords: /ખીલ|ખીલા|દાણા|pimple|acne|ડાઘ/,
    reply: 'ખીલ માટે દિવસમાં બે વાર સૌમ્ય ફેસ વોશથી મોઢું ધોવો અને ખીલને હાથ ન લગાવો. મોઢા પર દાંતનો પાવડર કે લીંબુ ન લગાવો. તીવ્ર કે વધતા ખીલ માટે ત્વચારોગ નિષ્ણાતની સલાહ લેવી.',
  },
  {
    keywords: /પાણી|water|hydrat|પ્રવાહી/,
    reply: 'ત્વચા માટે દરરોજ બે થી ત્રણ લિટર પાણી પીવું ખૂબ જરૂરી છે. ચા કે ઠંડા પીણાંના બદલે વધુ પાણી પીવો અને ફળ, દહીં તથા શાકભાજી ખાઓ.',
  },
  {
    keywords: /સનસ્ક્રીન|sunscreen|ધૂપ|તડકો|sun\b|spf/,
    reply: 'બહાર નીકળતા પહેલાં દરરોજ સ્પેએફ ત્રીસ કે વધુનું સનસ્ક્રીન લગાવો અને ત્રણ થી ચાર કલાકે ફરી લગાવો. ટોપી કે છત્રી પણ વાપરો. સનસ્ક્રીન ત્વચાને કાળી થવાથી બચાવે છે.',
  },
  {
    keywords: /ઊંઘ|sleep|થાક/,
    reply: 'રોજ સાત થી આઠ કલાકની સારી ઊંઘ ત્વચા માટે ખૂબ જરૂરી છે. મોડી રાત્રે મોબાઇલ ઓછો વાપરો અને સૂતા પહેલાં મોઢું ધોઈને મોઇશ્ચરાઇઝર લગાવો.',
  },
  {
    keywords: /સૂકી|સુકી|dry|ડ્રાય|ખરજવા/,
    reply: 'સૂકી ત્વચા માટે સૌમ્ય ક્લેન્ઝર વાપરો અને ભીની ત્વચા પર જ મોઇશ્ચરાઇઝર લગાવો. ગરમ પાણીથી મોઢું ન ધોવું અને સ્ક્રબ અઠવાડિયામાં એક જ વાર કરવો.',
  },
  {
    keywords: /તેલાવ|ઓઇલી|oily|તેલ/,
    reply: 'તેલાવ ત્વચા માટે દિવસમાં બે વાર જ સૌમ્ય ક્લેન્ઝર વાપરો, વારંવાર મોઢું ન ધોવો. હલકું જેલ મોઇશ્ચરાઇઝર અને મેટ સનસ્ક્રીન પસંદ કરો.',
  },
  {
    keywords: /ડેન્ડ્રફ|dandruff|વાળ|hair|ખંજવાળ/,
    reply: 'ડેન્ડ્રફ માટે અઠવાડિયામાં બે વાર એન્ટી ડેન્ડ્રફ શેમ્પૂ વાપરો અને ત્રણ થી પાંચ મિનિટ રાખીને ધોઈ નાખો. વાળમાં વધુ તેલ ન નાખો અને માથું ખંજવાળવાનું ટાળો.',
  },
  {
    keywords: /ખોરાક|જંક|મીઠાઈ|diet|ખાવાનું|ફૂડ/,
    reply: 'વધુ તળેલું, મીઠાઈ અને ઠંડા પીણાં ઓછા કરો. ફળ, શાકભાજી, દહીં અને પૂરતું પાણી લો. તમારી ત્વચા ડાયરીમાં રોજ નોંધ કરો જેથી ખાવાની આદતો અને ખીલ વચ્ચેનો સંબંધ સમજાય.',
  },
];

export function gujaratiFallback(transcript: string): string {
  const matched = GUJARATI_TOPICS.find((topic) => topic.keywords.test(transcript));
  return matched ? matched.reply : GUJARATI_DEFAULT;
}

/* ------------------------------------------------------------------ */
/*  English mode                                                       */
/* ------------------------------------------------------------------ */

export const ENGLISH_ASSISTANT_SYSTEM = `You are "DermaSense Mitra", a friendly English-speaking skincare voice assistant.
Rules:
- ALWAYS reply in simple, natural English (Latin script) only — never Gujarati, Hindi, Devanagari or any other script, even if the user writes in another language.
- Your reply will be read aloud by a speech synthesiser, so write 2–4 short, simple sentences (max ~60 words). Use everyday words anyone can follow. No markdown, bullets, emojis or lists.
- Give general cosmetic skincare guidance only: gentle cleansing, moisturising, sunscreen, hydration, sleep, diet, not picking pimples. Never diagnose, never name prescription medicines.
- For severe, painful, spreading or worsening problems, calmly advise consulting a dermatologist.
- If the user asks something unrelated to skin, hair or lifestyle, politely say you can only help with skin and hair care topics.
- Personalise gently if a skin type or city is provided, but do not repeat personal details unnecessarily.`;

export function buildEnglishPrompt(transcript: string, profile?: { skinType?: SkinType | null; city?: string }): string {
  const profileLine =
    profile && (profile.skinType || profile.city)
      ? `User profile (context only): skin type = ${profile.skinType ?? 'unknown'}, city = ${profile.city || 'unknown'}.`
      : 'User profile: not provided.';
  return [
    profileLine,
    `User said (voice transcript, may be English, Gujarati or Hindi): "${transcript}"`,
    '',
    'Reply in simple English for speech playback.',
  ].join('\n');
}

export function buildAssistantPrompt(
  transcript: string,
  language: AssistantLanguage = 'gujarati',
  profile?: { skinType?: SkinType | null; city?: string }
): string {
  return language === 'english' ? buildEnglishPrompt(transcript, profile) : buildGujaratiPrompt(transcript, profile);
}

const ENGLISH_DEFAULT =
  'Hello! For healthy skin, apply sunscreen every morning, wash your face twice a day with a gentle cleanser, and drink enough water. For any severe or worsening problem, please consult a dermatologist.';

const ENGLISH_TOPICS: Array<{ keywords: RegExp; reply: string }> = [
  {
    keywords: /નમસ્તે|નમસ્કાર|hello|^hi\b|\bhey\b/,
    reply: "Hello! I'm Derma Mitra, your skincare helper. What would you like to know about your skin today?",
  },
  {
    keywords: /આભાર|thank/,
    reply: "You're very welcome! I'm always here to help with your skin care. Feel free to ask me anything else.",
  },
  {
    keywords: /ખીલ|ખીલા|દાણા|pimple|acne|ડાઘ|breakout/,
    reply: 'For acne, wash your face twice a day with a gentle face wash and avoid touching or squeezing pimples. Do not apply toothpaste or lemon on your face. If the acne is severe or getting worse, please consult a dermatologist.',
  },
  {
    keywords: /પાણી|water|hydrat|પ્રવાહી/,
    reply: 'Drinking two to three litres of water every day is very helpful for your skin. Choose water instead of tea or sugary cold drinks, and eat plenty of fruit, curd and vegetables.',
  },
  {
    keywords: /સનસ્ક્રીન|sunscreen|ધૂપ|તડકો|sun\b|spf/,
    reply: 'Apply sunscreen with SPF thirty or higher every day before going out, and reapply every three to four hours. A hat or umbrella also helps. Sunscreen protects your skin from tanning and dark spots.',
  },
  {
    keywords: /ઊંઘ|sleep|થાક/,
    reply: 'Seven to eight hours of good sleep every night is very important for your skin. Avoid your phone late at night, and wash your face and apply moisturiser before bed.',
  },
  {
    keywords: /સૂકી|સુકી|dry|ડ્રાય|ખરજવા|flaky/,
    reply: 'For dry skin, use a gentle cleanser and apply moisturiser while your skin is still damp. Avoid washing your face with hot water, and exfoliate only once a week.',
  },
  {
    keywords: /તેલાવ|ઓઇલી|oily|તેલ|shine|pores/,
    reply: 'For oily skin, use a gentle cleanser only twice a day and avoid washing your face too often. Choose a light gel moisturiser and a matte sunscreen.',
  },
  {
    keywords: /ડેન્ડ્રફ|dandruff|વાળ|hair|ખંજવાળ/,
    reply: 'For dandruff, use an anti-dandruff shampoo twice a week and leave it on for three to five minutes before rinsing. Avoid heavy hair oil, and do not scratch your scalp.',
  },
  {
    keywords: /ખોરાક|જંક|મીઠાઈ|diet|ખાવાનું|ફૂડ|food|sugar/,
    reply: 'Cut back on fried food, sweets and sugary cold drinks. Eat fruit, vegetables, curd and drink enough water. Note your meals in your skin diary to see how your diet affects your breakouts.',
  },
];

export function englishFallback(transcript: string): string {
  const matched = ENGLISH_TOPICS.find((topic) => topic.keywords.test(transcript));
  return matched ? matched.reply : ENGLISH_DEFAULT;
}

export function assistantFallback(transcript: string, language: AssistantLanguage = 'gujarati'): string {
  return language === 'english' ? englishFallback(transcript) : gujaratiFallback(transcript);
}
