import sharp from 'sharp';
import type { MoleMetrics } from '../models/MoleLog.js';

export type MoleAlertLevel = 'baseline' | 'none' | 'watch' | 'alert';
export type MoleComparisonResult = {
  previousId: string | null;
  areaChangePct: number | null;
  irregularityDelta: number | null;
  alertLevel: MoleAlertLevel;
  message: string;
};

const SIZE = 256;
const BORDER_PX = 12;

export type StoredMoleMetrics = MoleMetrics;

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Very lightweight, explainable image analysis for mole photos.
 * Converts to greyscale, estimates surrounding skin tone from the border band,
 * segments the darkest central blob and derives area / border irregularity / asymmetry.
 * This is a demo screening aid — it is NOT a clinical or diagnostic tool.
 */
export async function analyzeMolePixels(buffer: Buffer): Promise<StoredMoleMetrics> {
  const empty: StoredMoleMetrics = {
    detected: false,
    areaPercent: 0,
    equivalentDiameterPx: 0,
    borderIrregularity: 0,
    asymmetry: 0,
    circularity: 1,
    confidence: 0,
  };

  let grey: Buffer;
  try {
    const result = await sharp(buffer)
      .removeAlpha()
      .resize(SIZE, SIZE, { fit: 'cover' })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    grey = result.data;
  } catch {
    return empty;
  }
  if (grey.length < SIZE * SIZE) return empty;

  // 1. Estimate background skin brightness from the border frame.
  const borderVals: number[] = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (x < BORDER_PX || y < BORDER_PX || x >= SIZE - BORDER_PX || y >= SIZE - BORDER_PX) {
        borderVals.push(grey[y * SIZE + x]);
      }
    }
  }
  borderVals.sort((a, b) => a - b);
  const bg = borderVals[Math.floor(borderVals.length / 2)] ?? 150;

  // 2. Threshold darker pixels.
  const threshold = bg - Math.max(22, bg * 0.16);
  const dark = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < dark.length; i += 1) dark[i] = grey[i] <= threshold ? 1 : 0;

  // 3. Find connected components (4-neighbour) and pick the best candidate.
  const labels = new Int32Array(SIZE * SIZE).fill(-1);
  type Comp = { pixels: number[]; touchesBorder: boolean; minX: number; maxX: number; minY: number; maxY: number };
  const comps: Comp[] = [];
  const queue = new Int32Array(SIZE * SIZE);
  for (let start = 0; start < dark.length; start += 1) {
    if (!dark[start] || labels[start] !== -1) continue;
    const id = comps.length;
    const comp: Comp = { pixels: [], touchesBorder: false, minX: SIZE, maxX: 0, minY: SIZE, maxY: 0 };
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    labels[start] = id;
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % SIZE;
      const y = (idx - x) / SIZE;
      comp.pixels.push(idx);
      if (x < 2 || y < 2 || x >= SIZE - 2 || y >= SIZE - 2) comp.touchesBorder = true;
      if (x < comp.minX) comp.minX = x;
      if (x > comp.maxX) comp.maxX = x;
      if (y < comp.minY) comp.minY = y;
      if (y > comp.maxY) comp.maxY = y;
      const neighbours = [idx - 1, idx + 1, idx - SIZE, idx + SIZE];
      for (let n = 0; n < 4; n += 1) {
        const ni = neighbours[n];
        if (ni < 0 || ni >= dark.length) continue;
        if (n === 0 && x === 0) continue;
        if (n === 1 && x === SIZE - 1) continue;
        if (!dark[ni] || labels[ni] !== -1) continue;
        labels[ni] = id;
        queue[tail++] = ni;
      }
    }
    comps.push(comp);
  }

  if (comps.length === 0) return empty;

  const minArea = Math.round(SIZE * SIZE * 0.002); // 0.2% of the frame
  const central = comps.filter((c) => !c.touchesBorder && c.pixels.length >= minArea);
  const pool = central.length ? central : comps.filter((c) => c.pixels.length >= minArea);
  if (pool.length === 0) return empty;
  pool.sort((a, b) => b.pixels.length - a.pixels.length);
  const comp = pool[0];
  const area = comp.pixels.length;
  const areaPercent = (area / (SIZE * SIZE)) * 100;

  // Reject absurdly large "blobs" (shadows, hair covering the frame) as low confidence.
  const tooBig = areaPercent > 45;

  // 4. Perimeter + circularity.
  const mask = new Uint8Array(SIZE * SIZE);
  for (const idx of comp.pixels) mask[idx] = 1;
  let perimeter = 0;
  for (const idx of comp.pixels) {
    const x = idx % SIZE;
    const y = (idx - x) / SIZE;
    if (x === 0 || !mask[idx - 1]) perimeter += 1;
    if (x === SIZE - 1 || !mask[idx + 1]) perimeter += 1;
    if (y === 0 || !mask[idx - SIZE]) perimeter += 1;
    if (y === SIZE - 1 || !mask[idx + SIZE]) perimeter += 1;
  }
  perimeter = Math.max(perimeter, 4);
  const circularity = clamp01((4 * Math.PI * area) / (perimeter * perimeter));
  // Map circularity to a friendly 0-100 irregularity score (0 = round, 100 = very irregular).
  const borderIrregularity = Math.round(clamp01((1 - circularity) * 1.7) * 100);

  // 5. Asymmetry via horizontal & vertical flips (centroid-relative).
  let sumX = 0;
  let sumY = 0;
  for (const idx of comp.pixels) {
    const x = idx % SIZE;
    sumX += x;
    sumY += (idx - x) / SIZE;
  }
  const cx = Math.round(sumX / area);
  const cy = Math.round(sumY / area);
  let diffH = 0;
  let diffV = 0;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const here = mask[y * SIZE + x];
      const xr = 2 * cx - x;
      const yr = 2 * cy - y;
      const flippedH = xr >= 0 && xr < SIZE ? mask[y * SIZE + xr] : 0;
      const flippedV = yr >= 0 && yr < SIZE ? mask[yr * SIZE + x] : 0;
      if (here !== flippedH) diffH += 1;
      if (here !== flippedV) diffV += 1;
    }
  }
  const asymmetryRatio = (diffH + diffV) / 2 / area;
  const asymmetry = Math.round(clamp01(asymmetryRatio * 140) * 100);

  // 6. Confidence from contrast and framing.
  let darkSum = 0;
  for (const idx of comp.pixels) darkSum += grey[idx];
  const meanDark = darkSum / area;
  const contrast = Math.max(0, bg - meanDark);
  const touchesEdge = comp.touchesBorder || comp.minX <= 6 || comp.minY <= 6 || comp.maxX >= SIZE - 7 || comp.maxY >= SIZE - 7;
  let confidence = 42 + Math.min(38, contrast * 1.3) + (central.length ? 12 : -15) - (touchesEdge ? 18 : 0) - (tooBig ? 35 : 0);
  confidence = Math.round(clamp01(confidence / 100) * 100);

  return {
    detected: !tooBig,
    areaPercent: round1(areaPercent),
    equivalentDiameterPx: Math.round(Math.sqrt((4 * area) / Math.PI)),
    borderIrregularity: tooBig ? 0 : borderIrregularity,
    asymmetry: tooBig ? 0 : asymmetry,
    circularity: Math.round(circularity * 100) / 100,
    confidence: Math.max(0, Math.min(95, confidence)),
  };
}

export function compareMoleMetrics(
  previous: { id: string; metrics: StoredMoleMetrics } | null,
  current: StoredMoleMetrics
): MoleComparisonResult {
  if (!current.detected) {
    return {
      previousId: null,
      areaChangePct: null,
      irregularityDelta: null,
      alertLevel: 'none',
      message:
        'We could not clearly detect a distinct mole or spot in this photo. Retake it in bright, even daylight with the spot centred and the camera about 10–15 cm away.',
    };
  }
  if (!previous) {
    return {
      previousId: null,
      areaChangePct: null,
      irregularityDelta: null,
      alertLevel: 'baseline',
      message: 'Baseline photo saved. Future photos of this same spot will be compared against it for changes in relative size and border irregularity.',
    };
  }

  const prevArea = previous.metrics.areaPercent;
  const areaChangePct = prevArea > 0 ? Math.round(((current.areaPercent - prevArea) / prevArea) * 1000) / 10 : null;
  const irregularityDelta = Math.round((current.borderIrregularity - previous.metrics.borderIrregularity) * 10) / 10;

  const growth = areaChangePct ?? 0;
  let alertLevel: MoleAlertLevel = 'none';
  let message = 'No significant change detected compared with your previous photo. Keep checking monthly in similar lighting.';

  if (growth >= 25 || irregularityDelta >= 15 || current.borderIrregularity >= 65 || current.asymmetry >= 45) {
    alertLevel = 'alert';
    message = `Noticeable change since your last photo${
      areaChangePct !== null ? ` (relative area ${growth >= 0 ? '+' : ''}${growth}%` : ' ('
    }${areaChangePct !== null ? ', ' : ''}border irregularity ${irregularityDelta >= 0 ? '+' : ''}${irregularityDelta} pts). This is a screening flag, not a diagnosis — please have a dermatologist examine this spot.`;
  } else if (growth >= 12 || irregularityDelta >= 8 || current.borderIrregularity >= 50 || current.asymmetry >= 35 || growth <= -25) {
    alertLevel = 'watch';
    message = `Mild change since your last photo${
      areaChangePct !== null ? ` (relative area ${growth >= 0 ? '+' : ''}${growth}%` : ' ('
    }${areaChangePct !== null ? ', ' : ''}border irregularity ${irregularityDelta >= 0 ? '+' : ''}${irregularityDelta} pts).${
      growth <= -25 ? ' A smaller area often just means a different camera distance or angle —' : ''
    } Keep monitoring and retake a photo in 2–4 weeks with the same lighting and distance.`;
  }

  return { previousId: previous.id, areaChangePct, irregularityDelta, alertLevel, message };
}
