const ADJECTIVES = ['Glow', 'Calm', 'Dewy', 'Bright', 'Gentle', 'Radiant', 'Fresh', 'Serene', 'Velvet', 'Lotus', 'Mint', 'Saffron', 'Pearl', 'Coral', 'Tulsi', 'Neem'];
const NOUNS = ['Seeker', 'Leaf', 'Bloom', 'Star', 'Soul', 'Petal', 'Drop', 'Muse', 'Spark', 'Wave', 'Fern', 'Breeze', 'Lotus', 'Sprout', 'Moon'];

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic-yet-varied anonymous alias such as "DewyPetal#4821". */
export function generateAlias(seed: string): string {
  const h = hash(seed);
  const adjective = ADJECTIVES[h % ADJECTIVES.length];
  const noun = NOUNS[Math.floor(h / ADJECTIVES.length) % NOUNS.length];
  const digits = String(1000 + (h % 9000));
  return `${adjective}${noun}#${digits}`;
}
