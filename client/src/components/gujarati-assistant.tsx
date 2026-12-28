"use client";

import * as React from "react";
import {
  Bot,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiClientError } from "@/lib/api";
import { transliterateGujarati } from "@/lib/gujarati-translit";
import type { AiSource } from "@/lib/types";
import { aiSourceLabel, cn } from "@/lib/utils";

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: { transcript: string };
  length: number;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
};
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

type AssistantLanguage = "gujarati" | "english";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: AiSource;
  /** Language the message is written in — used so speech playback always matches the text. */
  lang?: AssistantLanguage;
};

const LANG_STORAGE_KEY = "dermasense_assistant_lang";

const SPEECH: Record<AssistantLanguage, { recognition: string; utterance: string; label: string }> = {
  gujarati: { recognition: "gu-IN", utterance: "gu-IN", label: "Gujarati (gu-IN)" },
  english: { recognition: "en-IN", utterance: "en-IN", label: "English (en-IN)" },
};

type AssistantCopy = {
  launcherName: string;
  launcherSub: string;
  launcherAria: string;
  title: string;
  subtitle: string;
  greeting: string;
  suggestions: string[];
  thinking: string;
  listening: string;
  placeholder: string;
  inputAria: string;
  sendAria: string;
  speakAria: string;
  speakTitle: string;
  stopListeningAria: string;
  listen: string;
  playing: string;
  close: string;
  resetAria: string;
  muteAriaOn: string;
  muteAriaOff: string;
  muteTitleOn: string;
  muteTitleOff: string;
  languageGroupAria: string;
  voiceLabel: string;
  micNote: string;
  micNoteUnsupported: string;
  errorGeneric: string;
  errorReply: string;
  ttsUnsupported: string;
  autoplayBlocked: string;
  voiceUnavailable: string;
  noGujaratiVoice: string;
  noEnglishVoice: string;
  micUnsupported: string;
  micBlocked: string;
  noSpeech: string;
  micProblem: string;
  micStartFailed: string;
};

const COPY: Record<AssistantLanguage, AssistantCopy> = {
  gujarati: {
    launcherName: "દર્મા સાથી",
    launcherSub: "Gujarati assistant",
    launcherAria: "Open Gujarati voice assistant",
    title: "દર્મા સાથી",
    subtitle: "અવાજ + ટેક્સ્ટ · ગુજરાતી",
    greeting:
      "નમસ્તે! હું દર્મા સાથી છું. તમારી ત્વચા વિશે ગુજરાતીમાં પૂછો — ખીલ, સૂકાપણું, ડાર્ક સ્પોટ્સ કે સનસ્ક્રીન વિશે. માઇક દબાવીને બોલો અથવા નીચે લખો.",
    suggestions: [
      "મને ખીલ થાય છે, શું કરવું?",
      "ચહેરા પર સૂકાપણું છે",
      "સનસ્ક્રીન ક્યારે લગાવવી?",
      "ડાર્ક સ્પોટ્સ માટે શું કરવું?",
      "વાળમાં ડેન્ડ્રફ છે",
    ],
    thinking: "જવાબ વિચારી રહ્યું છે…",
    listening: "સાંભળી રહ્યું છે… બોલો",
    placeholder: "ગુજરાતીમાં લખો અથવા બોલો…",
    inputAria: "Message in Gujarati",
    sendAria: "Send message",
    speakAria: "Speak in Gujarati",
    speakTitle: "Speak in Gujarati (mic)",
    stopListeningAria: "Stop listening",
    listen: "સાંભળો",
    playing: "વાગી રહ્યું છે…",
    close: "બંધ કરો",
    resetAria: "Reset conversation",
    muteAriaOn: "Mute spoken replies",
    muteAriaOff: "Unmute spoken replies",
    muteTitleOn: "Spoken replies on",
    muteTitleOff: "Spoken replies off",
    languageGroupAria: "Assistant language",
    voiceLabel: "Voice",
    micNote: "Microphone uses your browser's speech service · Gujarati (gu-IN)",
    micNoteUnsupported: "Voice input unavailable in this browser — typing works everywhere.",
    errorGeneric: "કંઈક ખોટું થયું. ફરી પ્રયત્ન કરો.",
    errorReply: "માફ કરશો, હાલ જવાબ મળી શક્યો નથી. થોડી વારે ફરી પૂછો.",
    ttsUnsupported: "આ બ્રાઉઝરમાં અવાજ ચાલતો નથી — Chrome કે Edge વાપરો.",
    autoplayBlocked: "બ્રાઉઝરે આપોઆપ અવાજ રોક્યો છે — જવાબ પર “સાંભળો” દબાવો.",
    voiceUnavailable: "ગુજરાતી અવાજ ઉપલબ્ધ નથી — ડિવાઇસમાં ગુજરાતી ટેક્સ્ટ-ટુ-સ્પીચ વૉઇસ ઇન્સ્ટોલ કરો, અથવા English મોડમાં સાંભળો.",
    noGujaratiVoice: "આ ડિવાઇસ પર ગુજરાતી વૉઇસ મળી નથી, એટલે જવાબ ગુજરાતી ઉચ્ચારણમાં (Roman script) વંચાય છે. વધુ સારા અવાજ માટે Chrome વાપરો કે ગુજરાતી વૉઇસ ઇન્સ્ટોલ કરો.",
    noEnglishVoice: "No English voice was found — trying the default voice.",
    micUnsupported: "Voice input isn't supported in this browser. Please type in Gujarati below.",
    micBlocked: "Microphone permission was blocked. Allow mic access or type below.",
    noSpeech: "No speech detected — tap the mic and try again.",
    micProblem: "Voice recognition had a problem. You can type your question instead.",
    micStartFailed: "Could not start the microphone. Please try again.",
  },
  english: {
    launcherName: "Derma Mitra",
    launcherSub: "Skin assistant",
    launcherAria: "Open Derma Mitra voice assistant",
    title: "Derma Mitra",
    subtitle: "Voice + text · English",
    greeting:
      "Hi! I'm Derma Mitra, your skincare assistant. Ask me anything in English — acne, dryness, dark spots or sunscreen. Tap the mic and speak, or type below.",
    suggestions: [
      "I have acne, what should I do?",
      "My skin feels dry and tight",
      "When should I apply sunscreen?",
      "How do I fade dark spots?",
      "I have dandruff in my hair",
    ],
    thinking: "Thinking of a reply…",
    listening: "Listening… speak now",
    placeholder: "Type or speak in English…",
    inputAria: "Message in English",
    sendAria: "Send message",
    speakAria: "Speak in English",
    speakTitle: "Speak in English (mic)",
    stopListeningAria: "Stop listening",
    listen: "Listen",
    playing: "Playing…",
    close: "Close",
    resetAria: "Reset conversation",
    muteAriaOn: "Mute spoken replies",
    muteAriaOff: "Unmute spoken replies",
    muteTitleOn: "Spoken replies on",
    muteTitleOff: "Spoken replies off",
    languageGroupAria: "Assistant language",
    voiceLabel: "Voice",
    micNote: "Microphone uses your browser's speech service · English (en-IN)",
    micNoteUnsupported: "Voice input unavailable in this browser — typing works everywhere.",
    errorGeneric: "Something went wrong. Please try again.",
    errorReply: "Sorry, I couldn't get a reply right now. Please try again in a moment.",
    ttsUnsupported: "Speech playback isn't supported in this browser. Try Chrome or Edge.",
    autoplayBlocked: "Your browser blocked automatic audio — tap Listen on the reply to play it.",
    voiceUnavailable: "No speech voice is available for this language — install a voice in your device settings or try the other language.",
    noGujaratiVoice: "No Gujarati voice was found on this device — trying the default voice. For clearer speech use Chrome or switch to English.",
    noEnglishVoice: "No English voice was found — trying the default voice.",
    micUnsupported: "Voice input isn't supported in this browser. Please type in English below.",
    micBlocked: "Microphone permission was blocked. Allow mic access or type below.",
    noSpeech: "No speech detected — tap the mic and try again.",
    micProblem: "Voice recognition had a problem. You can type your question instead.",
    micStartFailed: "Could not start the microphone. Please try again.",
  },
};

function greetingFor(lang: AssistantLanguage): ChatMessage {
  return { id: "greeting", role: "assistant", text: COPY[lang].greeting, lang };
}

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function normalizeVoiceLang(value: string | undefined): string {
  return (value || "").toLowerCase().replace(/_/g, "-");
}

/**
 * Voice names (matched lowercased) that sound softer / calmer across platforms:
 * Windows (Microsoft …), Chrome/Android (Google …) and Apple (macOS/iOS).
 */
const CALM_NAME_HINTS = [
  "aria", "jenny", "ana", "michelle", "emily", "sonia", "libby", "samantha", "serena", "moira", "karen",
  "veena", "tessa", "neerja", "heera", "dhwani", "swara", "lekha",
];
const CALM_TONE_HINTS = ["natural", "neural", "online", "soft", "calm", "gentle", "warm", "smooth", "serene", "soothe", "relax", "mellow"];
/** Deeper, harsh or novelty voices that should never be chosen when a gentler voice exists. */
const HARSH_NAME_HINTS = [
  "david", "mark", "george", "guy", "ryan", "thomas", "ravi", "prabhat", "rishi", "niranjan",
  "alex", "fred", "daniel", "james", "aaron", "albert", "ralph", "junior", "denise", "kathy", "bad news",
  "good news", "bells", "boing", "bubbles", "cellos", "deranged", "hysterical", "jester", "organ",
  "trinoids", "whisper", "wobble", "zarvox", "espeak", "compact", "robot", "announce", "loud", "shout",
];

function calmVoiceScore(name: string): number {
  let score = 0;
  if (CALM_NAME_HINTS.some((hint) => name.includes(hint))) score += 3;
  if (CALM_TONE_HINTS.some((hint) => name.includes(hint))) score += 2;
  if (/\bfemale\b/.test(name)) score += 2;
  if (HARSH_NAME_HINTS.some((hint) => name.includes(hint))) score -= 4;
  if (/\bmale\b/.test(name)) score -= 3;
  // Google's TTS voices tend to be smooth and natural.
  if (name.includes("google")) score += 3;
  return score;
}

/**
 * Pick the best available voice for the requested language.
 * An exact Indian-language voice is preferred first, then the softest / calmest voice available
 * (so e.g. Heera is chosen over Ravi, and a calm English voice over a gruff or novelty one).
 */
function pickVoice(voices: SpeechSynthesisVoice[], lang: AssistantLanguage): SpeechSynthesisVoice | null {
  const ranked = voices
    .map((voice, order) => {
      const voiceLang = normalizeVoiceLang(voice.lang);
      const name = (voice.name || "").toLowerCase();
      const matches = lang === "gujarati" ? voiceLang.startsWith("gu") : voiceLang.startsWith("en");
      const exactLang = lang === "gujarati" ? voiceLang === "gu-in" : voiceLang === "en-in";
      return { voice, order, matches, score: (exactLang ? 10 : 0) + calmVoiceScore(name) };
    })
    .filter((v) => v.matches)
    .sort((a, b) => b.score - a.score || a.order - b.order);

  return ranked[0]?.voice ?? null;
}

/** Resolve once voices are populated, or after `timeoutMs` if the browser never provides any. */
function getLoadedVoices(synth: SpeechSynthesis, timeoutMs: number): Promise<SpeechSynthesisVoice[]> {
  const existing = synth.getVoices();
  if (existing.length) return Promise.resolve(existing);
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const done = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener("voiceschanged", done);
      window.clearTimeout(timer);
      resolve(synth.getVoices());
    };
    timer = window.setTimeout(done, timeoutMs);
    synth.addEventListener("voiceschanged", done);
  });
}

/** Reading speed: 1.5× the original pacing (base rates were Gujarati 0.9 / romanised 0.95 / English 1.0). */
const SPEECH_BASE_RATE_PERCENT: Record<"gujarati" | "romanised" | "english", number> = {
  gujarati: 90,
  romanised: 95,
  english: 100,
};
const SPEECH_RATE_MULTIPLIER = 1.5;
/** Softer, calmer delivery: slightly lowered pitch and volume. */
const CALM_SPEECH_PITCH = 0.9;
const CALM_SPEECH_VOLUME = 0.9;

function speechRate(mode: keyof typeof SPEECH_BASE_RATE_PERCENT): number {
  return Math.min(2, (SPEECH_BASE_RATE_PERCENT[mode] * SPEECH_RATE_MULTIPLIER) / 100);
}

const MAX_SPEECH_CHUNK = 160;

/**
 * Break a reply into short sentence-sized chunks. Chrome/Android cut off or stall on
 * long utterances, so speaking 1–2 sentences at a time is far more reliable.
 */
function splitForSpeech(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= MAX_SPEECH_CHUNK) return [clean];

  const sentences = clean.match(/[^.!?।]+[.!?।]*/g) ?? [clean];
  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    if (current) {
      chunks.push(current);
      current = "";
    }
  };

  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    const combined = current ? `${current} ${sentence}` : sentence;
    if (combined.length <= MAX_SPEECH_CHUNK) {
      current = combined;
      continue;
    }
    flush();
    if (sentence.length <= MAX_SPEECH_CHUNK) {
      current = sentence;
      continue;
    }
    // Single long sentence: wrap on word boundaries.
    let part = "";
    for (const word of sentence.split(" ")) {
      const candidate = part ? `${part} ${word}` : word;
      if (candidate.length > MAX_SPEECH_CHUNK) {
        if (part) chunks.push(part);
        part = word;
      } else {
        part = candidate;
      }
    }
    current = part;
  }
  flush();

  return chunks.length ? chunks : [clean];
}

export function GujaratiAssistant() {
  const [open, setOpen] = React.useState(false);
  const [lang, setLang] = React.useState<AssistantLanguage>("gujarati");
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [greetingFor("gujarati")]);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [interim, setInterim] = React.useState("");
  const [speechSupported, setSpeechSupported] = React.useState(false);
  const [voiceOn, setVoiceOn] = React.useState(true);
  const [speakingId, setSpeakingId] = React.useState<string | null>(null);

  const copy = COPY[lang];

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = React.useRef("");
  const voiceOnRef = React.useRef(true);
  const langRef = React.useRef<AssistantLanguage>("gujarati");
  const sendingRef = React.useRef(false);
  const chatVersionRef = React.useRef(0);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  // Keep references to queued utterances: Chrome can garbage-collect in-flight utterances and drop their events.
  const utterancesRef = React.useRef<SpeechSynthesisUtterance[]>([]);
  const synthVoicesRef = React.useRef<SpeechSynthesisVoice[]>([]);
  const speakTokenRef = React.useRef(0);
  const warnedNoVoiceRef = React.useRef<Partial<Record<AssistantLanguage, boolean>>>({});

  React.useEffect(() => {
    setSpeechSupported(!!getRecognitionCtor());
  }, []);

  React.useEffect(() => {
    voiceOnRef.current = voiceOn;
  }, [voiceOn]);

  React.useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  /* Restore the saved assistant language (client-only to avoid hydration mismatches). */
  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "english" || saved === "gujarati") {
        langRef.current = saved;
        setLang(saved);
        setMessages((prev) => (prev.length === 1 && prev[0]?.id === "greeting" ? [greetingFor(saved)] : prev));
      }
    } catch {
      /* storage may be blocked — default stays Gujarati */
    }
  }, []);

  /* Load TTS voices. Chrome populates them asynchronously and fires `voiceschanged`. */
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;
    const load = () => {
      const list = synth.getVoices();
      if (list.length) synthVoicesRef.current = list;
      return list;
    };
    load();
    synth.addEventListener("voiceschanged", load);
    const timers = [300, 1000, 2500].map((ms) => window.setTimeout(load, ms));
    return () => {
      synth.removeEventListener("voiceschanged", load);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  React.useEffect(() => {
    if (!open) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      transcriptRef.current = "";
      rec?.stop?.();
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
      speakTokenRef.current += 1;
      setListening(false);
      setInterim("");
      setSpeakingId(null);
    }
  }, [open]);

  React.useEffect(() => {
    return () => {
      speakTokenRef.current += 1;
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, []);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, open]);

  const stopSpeaking = React.useCallback(() => {
    speakTokenRef.current += 1;
    utterancesRef.current = [];
    setSpeakingId(null);
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
  }, []);

  const speak = React.useCallback((text: string, id: string, spokenLang: AssistantLanguage) => {
    const ui = COPY[spokenLang];
    if (typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      toast.error(ui.ttsUnsupported);
      return;
    }
    const synth = window.speechSynthesis;
    const token = speakTokenRef.current + 1;
    speakTokenRef.current = token;
    utterancesRef.current = [];
    setSpeakingId(id);

    // Cancel anything currently playing, then queue the new reply on the next tick
    // (Chrome drops an utterance started synchronously after cancel()).
    try {
      synth.cancel();
    } catch {
      /* ignore */
    }

    const begin = (pool: SpeechSynthesisVoice[]) => {
      if (speakTokenRef.current !== token) return;

      // No Gujarati voice on this device? Read a romanised version with the Indian-English
      // voice instead of staying silent on Gujarati script.
      const nativeVoice = pickVoice(pool, spokenLang);
      const romanise = spokenLang === "gujarati" && !nativeVoice;
      const fallbackVoice = pool.find((v) => v.default) ?? pool[0] ?? null;
      const voice = romanise
        ? (pickVoice(pool, "english") ?? fallbackVoice)
        : (nativeVoice ?? (spokenLang === "english" ? fallbackVoice : null));

      if (romanise) {
        if (!warnedNoVoiceRef.current.gujarati) {
          warnedNoVoiceRef.current.gujarati = true;
          toast.message(ui.noGujaratiVoice);
        }
      } else if (!voice && spokenLang === "english" && pool.length > 0 && !warnedNoVoiceRef.current.english) {
        warnedNoVoiceRef.current.english = true;
        toast.message(ui.noEnglishVoice);
      }

      const spokenText = romanise ? transliterateGujarati(text) : text;
      const chunks = splitForSpeech(spokenText);
      if (!chunks.length) {
        setSpeakingId(null);
        return;
      }

      const finish = () => {
        if (speakTokenRef.current === token) {
          setSpeakingId((cur) => (cur === id ? null : cur));
        }
      };

      let index = 0;
      const speakNext = () => {
        if (speakTokenRef.current !== token) return;
        if (index >= chunks.length) {
          finish();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        index += 1;
        utterance.lang = voice ? voice.lang : romanise || spokenLang === "english" ? "en-IN" : "gu-IN";
        if (voice) utterance.voice = voice;
        utterance.rate = speechRate(romanise ? "romanised" : spokenLang);
        utterance.pitch = CALM_SPEECH_PITCH;
        utterance.volume = CALM_SPEECH_VOLUME;
        utterance.onstart = () => {
          if (speakTokenRef.current === token) setSpeakingId(id);
        };
        utterance.onend = () => {
          speakNext();
        };
        utterance.onerror = (event) => {
          if (speakTokenRef.current !== token) return;
          const code = event.error;
          if (code === "canceled" || code === "interrupted") {
            finish();
            return;
          }
          if (code === "not-allowed") toast.error(ui.autoplayBlocked);
          else if (code === "language-unavailable" || code === "voice-unavailable") toast.error(ui.voiceUnavailable);
          finish();
        };
        utterancesRef.current.push(utterance);
        synth.speak(utterance);
      };

      window.setTimeout(() => {
        if (speakTokenRef.current !== token) return;
        try {
          // Engines occasionally stay paused after a prior cancel(); resume before speaking.
          synth.resume();
        } catch {
          /* ignore */
        }
        speakNext();
      }, 80);
    };

    const liveVoices = synth.getVoices();
    if (liveVoices.length) {
      synthVoicesRef.current = liveVoices;
      begin(liveVoices);
      return;
    }

    // The voice list can still be populating right after the first interaction.
    void getLoadedVoices(synth, 900).then((loaded) => {
      if (loaded.length) synthVoicesRef.current = loaded;
      begin(loaded.length ? loaded : synthVoicesRef.current);
    });
  }, []);

  const ask = React.useCallback(
    async (rawText: string) => {
      const text = rawText.replace(/\s+/g, " ").trim();
      if (!text || sendingRef.current) return;
      const usedLang = langRef.current;
      const ui = COPY[usedLang];
      const version = chatVersionRef.current;

      sendingRef.current = true;
      setSending(true);
      const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text, lang: usedLang };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setInterim("");

      try {
        const data = await apiFetch<{ reply: string; source: AiSource }>("/assistant/chat", {
          method: "POST",
          body: { transcript: text, language: usedLang },
        });
        // Drop the response if the user switched language or reset while it was loading.
        if (chatVersionRef.current !== version || langRef.current !== usedLang) return;
        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply,
          source: data.source,
          lang: usedLang,
        };
        setMessages((prev) => [...prev, botMsg]);
        if (voiceOnRef.current) speak(data.reply, botMsg.id, usedLang);
      } catch (err) {
        if (chatVersionRef.current !== version || langRef.current !== usedLang) return;
        const message = err instanceof ApiClientError ? err.message : ui.errorGeneric;
        toast.error(message);
        setMessages((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: "assistant", text: ui.errorReply, lang: usedLang },
        ]);
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [speak]
  );

  const toggleListening = React.useCallback(() => {
    if (listening) {
      recognitionRef.current?.stop?.();
      return;
    }
    const ui = COPY[langRef.current];
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      toast.error(ui.micUnsupported);
      return;
    }
    stopSpeaking();

    const recognition = new Ctor();
    recognition.lang = SPEECH[langRef.current].recognition;
    recognition.continuous = false;
    recognition.interimResults = true;
    transcriptRef.current = "";
    recognition.onresult = (event) => {
      let interimText = "";
      let finalText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const chunk = result[0]?.transcript ?? "";
        if (result.isFinal) finalText += chunk;
        else interimText += chunk;
      }
      if (finalText) transcriptRef.current = `${transcriptRef.current} ${finalText}`.trim();
      setInterim(`${interimText}`.trim() || transcriptRef.current);
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      setListening(false);
      const nowUi = COPY[langRef.current];
      const code = event.error ?? "";
      if (code === "not-allowed" || code === "service-not-allowed") {
        toast.error(nowUi.micBlocked);
      } else if (code === "no-speech") {
        toast.message(nowUi.noSpeech);
      } else if (code !== "aborted") {
        toast.error(nowUi.micProblem);
      }
    };
    recognition.onend = () => {
      // Ignore stale end events (e.g. after switching language or resetting the chat).
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setListening(false);
      setInterim("");
      const finalText = transcriptRef.current.trim();
      transcriptRef.current = "";
      if (finalText) void ask(finalText);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setInterim("");
      transcriptRef.current = "";
    } catch {
      recognitionRef.current = null;
      setListening(false);
      toast.error(ui.micStartFailed);
    }
  }, [ask, listening, stopSpeaking]);

  const switchLanguage = React.useCallback(
    (next: AssistantLanguage) => {
      if (next === langRef.current) return;
      chatVersionRef.current += 1;
      langRef.current = next;
      setLang(next);

      const rec = recognitionRef.current;
      recognitionRef.current = null;
      transcriptRef.current = "";
      rec?.stop?.();
      setListening(false);
      setInterim("");
      stopSpeaking();
      setInput("");
      // Start a clean conversation in the selected language so every visible label, reply and voice matches.
      setMessages([greetingFor(next)]);

      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
    },
    [stopSpeaking]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (input.trim()) void ask(input);
  }

  function resetChat() {
    chatVersionRef.current += 1;
    stopSpeaking();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    transcriptRef.current = "";
    rec?.stop?.();
    setListening(false);
    setInterim("");
    setMessages([greetingFor(langRef.current)]);
    setInput("");
  }

  return (
    <>
      {/* Floating launcher */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={copy.launcherAria}
        className="group fixed bottom-5 right-5 z-40 flex cursor-pointer items-center gap-2.5 rounded-full bg-primary py-2.5 pl-2.5 pr-4 text-primary-foreground shadow-lift transition-all hover:bg-pine-deep hover:shadow-[0_18px_40px_-12px_rgba(15,63,51,0.55)] print:hidden"
      >
        <span className="relative grid size-9 place-items-center rounded-full bg-accent text-white">
          <Mic className="size-4" />
          <span className="absolute inset-0 rounded-full ring-2 ring-accent/40 animate-pulse-ring" />
        </span>
        <span className="hidden flex-col items-start leading-none sm:flex">
          <span className="text-[12px] font-semibold">{copy.launcherName}</span>
          <span className="mt-0.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-white/60">
            {copy.launcherSub}
          </span>
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="top-auto bottom-4 left-auto right-4 flex h-[620px] max-h-[calc(100dvh-5.5rem)] w-[calc(100vw-2rem)] max-w-[400px] translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:bottom-6 sm:right-6"
          showCloseButton={false}
        >
          {/* Header */}
          <div className="relative bg-primary px-5 pb-4 pt-5 text-primary-foreground">
            <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-15" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/12 text-white">
                  <Bot className="size-5" />
                </span>
                <div className="min-w-0">
                  <DialogTitle className="truncate font-display text-lg text-white">{copy.title}</DialogTitle>
                  <DialogDescription className="flex items-center gap-1.5 text-[11.5px] text-white/65">
                    <Languages className="size-3 shrink-0" /> <span className="truncate">{copy.subtitle}</span>
                  </DialogDescription>
                </div>
              </div>
              <div className="relative flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setVoiceOn((v) => !v)}
                  className="grid size-8 cursor-pointer place-items-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label={voiceOn ? copy.muteAriaOn : copy.muteAriaOff}
                  title={voiceOn ? copy.muteTitleOn : copy.muteTitleOff}
                >
                  {voiceOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={resetChat}
                  className="grid size-8 cursor-pointer place-items-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label={copy.resetAria}
                  title={copy.resetAria}
                >
                  <RotateCcw className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-8 cursor-pointer place-items-center rounded-full bg-white/10 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-white/20"
                >
                  {copy.close}
                </button>
              </div>
            </div>

            {/* Language switch + active voice */}
            <div className="relative mt-3.5 flex items-center justify-between gap-3">
              <div
                role="group"
                aria-label={copy.languageGroupAria}
                className="inline-flex items-center rounded-full bg-white/10 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => switchLanguage("gujarati")}
                  aria-pressed={lang === "gujarati"}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors",
                    lang === "gujarati" ? "bg-white text-primary shadow-sm" : "text-white/70 hover:text-white"
                  )}
                >
                  ગુજરાતી
                </button>
                <button
                  type="button"
                  onClick={() => switchLanguage("english")}
                  aria-pressed={lang === "english"}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors",
                    lang === "english" ? "bg-white text-primary shadow-sm" : "text-white/70 hover:text-white"
                  )}
                >
                  English
                </button>
              </div>
              <span className="truncate text-[10.5px] text-white/55">
                {copy.voiceLabel}: {SPEECH[lang].label}
              </span>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="scroll-slim flex-1 space-y-3 overflow-y-auto bg-cream px-4 py-4">
            {messages.map((msg) =>
              msg.role === "user" ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[13.5px] leading-relaxed text-primary-foreground shadow-sm">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[92%] space-y-1.5">
                    <div className="rounded-2xl rounded-bl-md border border-border/70 bg-white px-4 py-3 text-[13.5px] leading-relaxed text-ink shadow-xs">
                      <span lang={msg.lang === "english" ? "en-IN" : "gu-IN"}>{msg.text}</span>
                      {msg.id !== "greeting" && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
                          <button
                            type="button"
                            onClick={() => speak(msg.text, msg.id, msg.lang ?? langRef.current)}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition-colors",
                              speakingId === msg.id
                                ? "bg-pine-soft text-primary"
                                : "text-muted-foreground hover:bg-secondary hover:text-ink"
                            )}
                          >
                            <Volume2 className="size-3" />
                            {speakingId === msg.id ? copy.playing : copy.listen}
                          </button>
                          {msg.source && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground/80">
                              <Sparkles className="size-3 text-accent" />
                              {aiSourceLabel(msg.source)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-border/70 bg-white px-4 py-2.5 text-[13px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> {copy.thinking}
                </div>
              </div>
            )}
          </div>

          {/* Suggestions + composer */}
          <div className="border-t border-border/70 bg-white px-4 pb-4 pt-3">
            {messages.length <= 1 && (
              <div className="scroll-slim mb-3 flex gap-1.5 overflow-x-auto pb-1">
                {copy.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void ask(s)}
                    className="shrink-0 cursor-pointer rounded-full border border-border bg-cream px-3 py-1.5 text-[11.5px] font-medium text-ink/75 transition-colors hover:border-primary/30 hover:bg-pine-soft hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {listening && (
              <div className="mb-3 flex items-center gap-2.5 rounded-2xl border border-[#f1c9c3] bg-[#fff6f4] px-3.5 py-2.5 text-[13px] text-[#a1362f]">
                <span className="relative grid size-6 place-items-center rounded-full bg-accent text-white">
                  <Mic className="size-3" />
                </span>
                <span className="flex-1 truncate">{interim || copy.listening}</span>
                <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className="w-0.5 animate-pulse rounded-full bg-accent"
                      style={{ height: `${6 + ((i * 5) % 9)}px`, animationDelay: `${i * 90}ms` }}
                    />
                  ))}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleListening}
                aria-label={listening ? copy.stopListeningAria : copy.speakAria}
                title={speechSupported ? copy.speakTitle : copy.micNoteUnsupported}
                className={cn(
                  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-all",
                  listening
                    ? "bg-accent text-white shadow-[0_0_0_5px_rgba(224,122,95,0.2)]"
                    : "bg-primary text-primary-foreground hover:bg-pine-deep"
                )}
              >
                {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={copy.placeholder}
                maxLength={600}
                aria-label={copy.inputAria}
                lang={lang === "english" ? "en-IN" : "gu-IN"}
                className="h-11 min-w-0 flex-1 rounded-full border border-input bg-cream px-4 text-[13.5px] text-ink outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              <Button
                type="submit"
                size="icon"
                className="size-11 shrink-0"
                disabled={!input.trim() || sending}
                aria-label={copy.sendAria}
              >
                <Send className="size-4" />
              </Button>
            </form>
            <p className="mt-2 text-center text-[10px] leading-snug text-muted-foreground/80">
              {speechSupported ? copy.micNote : copy.micNoteUnsupported}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
