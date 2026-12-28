import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  ASSISTANT_LANGUAGES,
  ENGLISH_ASSISTANT_SYSTEM,
  GUJARATI_ASSISTANT_SYSTEM,
  assistantFallback,
  buildAssistantPrompt,
} from '../prompts/gujaratiAssistant.js';
import { generateText } from '../services/gemini.js';
import { parse } from '../utils/http.js';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

const bodySchema = z.object({
  transcript: z.string().trim().min(1, 'Say or type something first').max(600),
  /** Reply language: "gujarati" (default) or "english". */
  language: z.enum(ASSISTANT_LANGUAGES).optional().default('gujarati'),
});

const GUJARATI_SCRIPT = /[\u0A80-\u0AFF]/;
const LATIN_SCRIPT = /[A-Za-z]/;
/** Devanagari … Sinhala (includes Gujarati) — never wanted in an English reply. */
const NON_ENGLISH_INDIC = /[\u0900-\u0DFF\u0E00-\u0FFF]/g;
/** Neighbouring scripts a Gujarati reply sometimes mixes in by mistake (keeps Gujarati 0A80–0AFF). */
const NON_GUJARATI_INDIC = /[\u0900-\u0A7F\u0B00-\u0DFF\u0E00-\u0FFF]/g;

/** Strip markdown / stray mixed-script characters and tidy whitespace so TTS reads clean text. */
function tidyForSpeech(raw: string, english: boolean): string {
  return raw
    .replace(english ? NON_ENGLISH_INDIC : NON_GUJARATI_INDIC, '')
    .replace(/[*`#_~]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([,.!?;:।])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * POST /api/assistant/chat (and legacy /assistant/gujarati)
 * Voice assistant transcript in → a short spoken-style reply in the selected language.
 */
async function handleAssistant(req: Request, res: Response) {
  const { transcript, language } = parse(bodySchema, req.body);
  const user = req.user!;
  const english = language === 'english';

  const result = await generateText({
    system: english ? ENGLISH_ASSISTANT_SYSTEM : GUJARATI_ASSISTANT_SYSTEM,
    prompt: buildAssistantPrompt(transcript, language, { skinType: user.skinType, city: user.city }),
    fallback: () => assistantFallback(transcript, language),
    temperature: 0.5,
  });

  let reply = result.data;
  let source = result.source;
  // Guarantee the reply matches the selected language so speech playback never reads the wrong one.
  if (source === 'gemini') {
    const cleaned = tidyForSpeech(reply, english);
    const wrongLanguage = english ? !LATIN_SCRIPT.test(cleaned) : !GUJARATI_SCRIPT.test(cleaned);
    if (wrongLanguage) {
      reply = assistantFallback(transcript, language);
      source = 'heuristic';
    } else {
      reply = cleaned;
    }
  }

  res.json({ reply, source, language });
}

assistantRouter.post('/chat', handleAssistant);
// Backwards-compatible path used by older clients and the smoke test.
assistantRouter.post('/gujarati', handleAssistant);
