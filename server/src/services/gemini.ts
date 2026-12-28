import { GoogleGenAI } from '@google/genai';
import type { ZodType } from 'zod';
import { env } from '../config/env.js';

export type AiSource = 'gemini' | 'heuristic';
export type ImageInput = { data: string; mimeType: string };
export type AiResult<T> = { data: T; source: AiSource };

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI | null {
  if (!env.geminiEnabled) return null;
  if (!client) client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}

export const AI_TIMEOUT_MS = 45_000;

/** Retry once for transient Gemini errors (503 high demand / 429 rate limit). */
async function withTransientRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      const transient = /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(message);
      if (attempt < attempts - 1 && transient) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Ask Gemini for a strict JSON response and validate it with Zod.
 * If Gemini is not configured, times out, errors, or returns invalid JSON,
 * the deterministic `fallback` is returned instead so the product keeps working.
 */
export async function generateStructured<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  validator: ZodType<T>;
  fallback: () => T | Promise<T>;
  image?: ImageInput;
  temperature?: number;
}): Promise<AiResult<T>> {
  const ai = getClient();
  if (ai) {
    try {
      const parts: Array<Record<string, unknown>> = [{ text: opts.prompt }];
      if (opts.image) {
        parts.push({ inlineData: { mimeType: opts.image.mimeType, data: opts.image.data } });
      }
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: env.GEMINI_MODEL,
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: opts.system,
            responseMimeType: 'application/json',
            responseSchema: opts.schema as never,
            temperature: opts.temperature ?? 0.4,
            abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
          },
        })
      );
      const text = response.text;
      if (!text) throw new Error('Empty response from Gemini');
      const json = JSON.parse(text) as unknown;
      const parsed = opts.validator.safeParse(json);
      if (!parsed.success) {
        throw new Error(
          `Gemini JSON failed schema validation: ${parsed.error.issues
            .slice(0, 3)
            .map((i) => `${i.path.join('.')} ${i.message}`)
            .join('; ')}`
        );
      }
      return { data: parsed.data, source: 'gemini' };
    } catch (err) {
      console.warn(
        `⚠️  Gemini structured call failed (${err instanceof Error ? err.message : String(err)}). Using heuristic fallback.`
      );
    }
  }
  return { data: await opts.fallback(), source: 'heuristic' };
}

/** Plain-text Gemini generation (used for the Gujarati voice assistant). */
export async function generateText(opts: {
  system: string;
  prompt: string;
  fallback: () => string;
  temperature?: number;
}): Promise<AiResult<string>> {
  const ai = getClient();
  if (ai) {
    try {
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: env.GEMINI_MODEL,
          contents: [{ role: 'user', parts: [{ text: opts.prompt }] }],
          config: {
            systemInstruction: opts.system,
            temperature: opts.temperature ?? 0.5,
            abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
          },
        })
      );
      const text = response.text?.trim();
      if (!text) throw new Error('Empty response from Gemini');
      return { data: text, source: 'gemini' };
    } catch (err) {
      console.warn(
        `⚠️  Gemini text call failed (${err instanceof Error ? err.message : String(err)}). Using heuristic fallback.`
      );
    }
  }
  return { data: opts.fallback(), source: 'heuristic' };
}
