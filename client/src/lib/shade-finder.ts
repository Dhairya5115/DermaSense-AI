import type { SkinToneInfo, Undertone } from "./types";

export type ShadePick = {
  type: string;
  shade: string;
  examples: string;
  tip: string;
};

export type ShadeResult = {
  depth: string;
  undertone: Undertone;
  undertoneLabel: string;
  summary: string;
  picks: ShadePick[];
  tips: string[];
};

const DEPTHS: Record<string, { foundation: string; tint: string; concealer: string }> = {
  "Very Fair": { foundation: "Porcelain / Ivory", tint: "Very Light Beige", concealer: "Fair Ivory" },
  Fair: { foundation: "Light Sand / Alabaster", tint: "Fair–Light Beige", concealer: "Light Ivory" },
  Light: { foundation: "Light Beige / Warm Nude", tint: "Light Natural", concealer: "Light Beige" },
  "Light Medium": { foundation: "Natural Beige / Sand", tint: "Light–Medium Beige", concealer: "Medium Light" },
  Medium: { foundation: "Natural Beige / Warm Tan", tint: "Medium Beige", concealer: "Medium Natural" },
  Tan: { foundation: "Honey / Caramel", tint: "Tan / Warm Honey", concealer: "Tan Golden" },
  Deep: { foundation: "Chestnut / Toffee", tint: "Deep Tan / Chestnut", concealer: "Deep Tan" },
  "Rich Deep": { foundation: "Espresso / Ebony", tint: "Rich Deep Brown", concealer: "Deep Espresso" },
};

const UNDERTONES: Record<Undertone, { label: string; descriptor: string; short: string }> = {
  warm: { label: "Warm", descriptor: "golden, honey or peach", short: "golden-peach" },
  cool: { label: "Cool", descriptor: "rose, pink or berry", short: "rosy-pink" },
  neutral: { label: "Neutral", descriptor: "balanced neutral (neither too pink nor too yellow)", short: "neutral" },
  olive: { label: "Olive", descriptor: "olive or green-gold", short: "olive-gold" },
};

/**
 * Maps a canvas-sampled skin tone (HEX + undertone + depth category) to
 * indicative foundation, tinted-sunscreen and concealer shade families.
 */
export function findShades(tone: SkinToneInfo): ShadeResult {
  const depthKey = DEPTHS[tone.shadeCategory] ? tone.shadeCategory : "Medium";
  const depth = DEPTHS[depthKey];
  const under = UNDERTONES[tone.undertone] ?? UNDERTONES.neutral;

  return {
    depth: depthKey,
    undertone: tone.undertone,
    undertoneLabel: under.label,
    summary: `Your cheek sample (${tone.hex.toUpperCase()}) reads as a ${depthKey.toLowerCase()} depth with a ${under.label.toLowerCase()} undertone. Look for ${depth.foundation.toLowerCase()} shades that lean ${under.descriptor}.`,
    picks: [
      {
        type: "Foundation",
        shade: `${depth.foundation} with a ${under.short} base`,
        examples: "Maybelline Fit Me Matte + Poreless · L'Oréal Paris True Match · Lakmé Absolute Mattreal Mousse",
        tip: "Swatch two neighbouring shades along your jawline, not your wrist, and check in daylight.",
      },
      {
        type: "Tinted sunscreen",
        shade: `${depth.tint} tint leaning ${under.short}`,
        examples: "Dot & Key Tinted Sunscreen SPF 50 · Aqualogica Glow+ Tinted Sunscreen · Minimalist Tinted Sunscreen SPF 50",
        tip: "Tinted sunscreens are sheerer than foundation — go one shade lighter if you are between depths, and reapply every 3–4 hours.",
      },
      {
        type: "Concealer",
        shade: `${depth.concealer} (one shade lighter for under-eyes)`,
        examples: "Maybelline Instant Age Rewind · Swiss Beauty Hide & Conceal · Lakmé Absolute Concealer",
        tip: "Match the concealer to your cheek tone for blemishes; use one shade lighter only under the eyes.",
      },
    ],
    tips: [
      "Wait 10 minutes after swatching — foundation can oxidise and darken slightly on Indian skin.",
      "Oily skin: choose a matte or semi-matte base; dry skin: choose a dewy, hydrating formula.",
      "Shade matches are indicative and for cosmetic guidance only — always swatch in-store under natural light.",
    ],
  };
}
