/**
 * Lightweight Gujarati → Latin transliteration used ONLY as a speech fallback.
 *
 * When a device/browser has no Gujarati text-to-speech voice, browsers either stay silent
 * or read Gujarati script with an English voice (which sounds like nothing). Reading a
 * romanised version with an Indian-English voice is far more useful than silence.
 * This is not a scholarly IAST transliteration — it is tuned for how an en-IN voice
 * pronounces words (e.g. "chhe", "chhu", "aa", "ee", dropped final schwa).
 */

const INDEPENDENT_VOWELS: Record<string, string> = {
  "અ": "a",
  "આ": "aa",
  "ઇ": "i",
  "ઈ": "ee",
  "ઉ": "u",
  "ઊ": "oo",
  "ઋ": "ri",
  "ઌ": "li",
  "ઍ": "e",
  "એ": "e",
  "ઐ": "ai",
  "ઑ": "o",
  "ઓ": "o",
  "ઔ": "au",
};

const CONSONANTS: Record<string, string> = {
  "ક": "k",
  "ખ": "kh",
  "ગ": "g",
  "ઘ": "gh",
  "ઙ": "ng",
  "ચ": "ch",
  "છ": "chh",
  "જ": "j",
  "ઝ": "jh",
  "ઞ": "ny",
  "ટ": "t",
  "ઠ": "th",
  "ડ": "d",
  "ઢ": "dh",
  "ણ": "n",
  "ત": "t",
  "થ": "th",
  "દ": "d",
  "ધ": "dh",
  "ન": "n",
  "પ": "p",
  "ફ": "f",
  "બ": "b",
  "ભ": "bh",
  "મ": "m",
  "ય": "y",
  "ર": "r",
  "લ": "l",
  "ળ": "l",
  "વ": "v",
  "શ": "sh",
  "ષ": "sh",
  "સ": "s",
  "હ": "h",
};

const VOWEL_SIGNS: Record<string, string> = {
  "ા": "aa",
  "િ": "i",
  "ી": "ee",
  "ુ": "u",
  "ૂ": "oo",
  "ૃ": "ri",
  "ૄ": "ree",
  "ૅ": "e",
  "ે": "e",
  "ૈ": "ai",
  "ૉ": "o",
  "ો": "o",
  "ૌ": "au",
};

const VIRAMA = "્";
const ANUSVARA = "ં";
const CANDRABINDU = "ઁ";
const VISARGA = "ઃ";
const NUKTA = "ઽ";
const ZWJ = "\u200D";
const ZWNJ = "\u200C";
const OM = "ૐ";

export function transliterateGujarati(input: string): string {
  const chars = Array.from(input);
  let out = "";
  let pendingConsonant = false;

  /**
   * Finish a pending consonant. In Gujarati the inherent "a" is dropped at the end of a
   * word, so `dropInherent` is true for whitespace/punctuation/end-of-text.
   */
  const flushInherent = (dropInherent: boolean) => {
    if (pendingConsonant) {
      if (!dropInherent) out += "a";
      pendingConsonant = false;
    }
  };

  for (const ch of chars) {
    if (ch === ZWJ || ch === ZWNJ || ch === NUKTA) continue;

    const consonant = CONSONANTS[ch];
    if (consonant) {
      flushInherent(false);
      out += consonant;
      pendingConsonant = true;
      continue;
    }

    const sign = VOWEL_SIGNS[ch];
    if (sign) {
      out += sign;
      pendingConsonant = false;
      continue;
    }

    if (ch === VIRAMA) {
      pendingConsonant = false;
      continue;
    }

    if (ch === ANUSVARA || ch === CANDRABINDU) {
      flushInherent(false);
      out += "n";
      continue;
    }

    if (ch === VISARGA) {
      flushInherent(false);
      out += "h";
      continue;
    }

    const vowel = INDEPENDENT_VOWELS[ch];
    if (vowel) {
      flushInherent(true);
      out += vowel;
      continue;
    }

    if (ch === OM) {
      flushInherent(true);
      out += "om";
      continue;
    }

    const code = ch.charCodeAt(0);
    if (code >= 0x0ae6 && code <= 0x0aef) {
      flushInherent(true);
      out += String(code - 0x0ae6);
      continue;
    }

    if (ch === "।" || ch === "॥") {
      flushInherent(true);
      out += ".";
      continue;
    }

    // Whitespace, punctuation, Latin letters and anything else act as a word boundary.
    // Gujarati drops the final inherent vowel of a word (ઘર → ghar, સ્ક્રીન → skreen).
    flushInherent(!/[A-Za-z0-9]/.test(ch));
    out += ch;
  }

  flushInherent(true);
  return out.replace(/[ \t]{2,}/g, " ").trim();
}
