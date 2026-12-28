/**
 * On-device face-zone preview built on MediaPipe Face Landmarker.
 * Everything here runs in the browser: landmarks → zone ellipses → sampled RGB → skin tone
 * (hex, undertone, depth) + a tinted overlay. Final zone scores come from the API.
 */
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import type { SkinToneInfo, Undertone, ZoneKey } from "./types";

export type Point = { x: number; y: number };
export type ZoneEllipse = { key: ZoneKey; label: string; cx: number; cy: number; rx: number; ry: number };

export type FacePreview = {
  faceDetected: boolean;
  width: number;
  height: number;
  landmarks: Point[] | null;
  zones: ZoneEllipse[];
  skinTone: SkinToneInfo | null;
  message: string;
};

const MODEL_URL = "/models/face_landmarker.task";
const WASM_URL = "/mediapipe/wasm";

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

/**
 * MediaPipe's WASM runtime reports harmless INFO lines (e.g. "Created TensorFlow Lite XNNPACK delegate")
 * through console.error, which makes Next.js dev overlay flag them as errors. Filter just those lines.
 */
function quietTfliteInfoLogs() {
  const g = globalThis as typeof globalThis & { __dermasenseTfliteQuiet?: boolean };
  if (g.__dermasenseTfliteQuiet || typeof console === "undefined") return;
  g.__dermasenseTfliteQuiet = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && /^INFO: Created TensorFlow Lite\b/.test(args[0])) return;
    original(...args);
  };
}

export async function loadFaceLandmarker(): Promise<FaceLandmarker> {
  if (typeof window === "undefined") throw new Error("Face analysis only runs in the browser");
  quietTfliteInfoLogs();
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
      const create = async (delegate: "GPU" | "CPU") =>
        vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: "IMAGE",
          numFaces: 1,
          minFaceDetectionConfidence: 0.4,
          minFacePresenceConfidence: 0.4,
        });
      try {
        return await create("GPU");
      } catch {
        return await create("CPU");
      }
    })().catch((err) => {
      landmarkerPromise = null;
      throw err;
    });
  }
  return landmarkerPromise;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function rgbToHsl(r: number, g: number, b: number) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6;
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: clamp01(s), l: clamp01(l) };
}

function toHex(r: number, g: number, b: number) {
  const h = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

export function classifyUndertone(r: number, g: number, b: number): Undertone {
  const { h, s } = rgbToHsl(r, g, b);
  if (s < 0.11) return "neutral";
  if (h >= 330 || h < 12) return "cool";
  if (h >= 12 && h < 34) return "warm";
  if (h >= 34 && h <= 60) return "olive";
  return "neutral";
}

export function classifyDepth(luminance: number): string {
  if (luminance >= 0.84) return "Very Fair";
  if (luminance >= 0.77) return "Fair";
  if (luminance >= 0.7) return "Light";
  if (luminance >= 0.63) return "Light Medium";
  if (luminance >= 0.53) return "Medium";
  if (luminance >= 0.42) return "Tan";
  if (luminance >= 0.3) return "Deep";
  return "Rich Deep";
}

/** Compute the four zone ellipses (in image pixel coordinates) from 478 face landmarks. */
export function buildZones(pts: Point[]): ZoneEllipse[] {
  const p = (i: number): Point => pts[i] ?? { x: 0, y: 0 };
  const top = p(10);
  const chin = p(152);
  const leftEdge = p(234);
  const rightEdge = p(454);
  const browL = p(105);
  const browR = p(334);
  const noseTip = p(4);
  const noseBridge = p(168);
  const cheekL = p(50);
  const cheekR = p(280);

  const fw = Math.max(40, dist(leftEdge, rightEdge));
  const fh = Math.max(40, dist(top, chin));
  const browMidY = (browL.y + browR.y) / 2;
  const faceMidX = (leftEdge.x + rightEdge.x) / 2;

  const foreheadCy = top.y + (browMidY - top.y) * 0.52;
  const foreheadRy = Math.max(12, (browMidY - top.y) * 0.26);
  const foreheadCx = (browL.x + browR.x) / 2 * 0.5 + faceMidX * 0.5;
  const foreheadRx = fw * 0.33;

  const noseCx = noseTip.x * 0.6 + noseBridge.x * 0.4;
  const noseCy = noseBridge.y + (noseTip.y - noseBridge.y) * 0.62;
  const noseRx = fw * 0.135;
  const noseRy = fh * 0.15;

  const cheekCy = (cheekL.y + cheekR.y) / 2;
  const cheekRx = fw * 0.15;
  const cheekRy = fh * 0.115;

  const chinCx = chin.x;
  const chinCy = chin.y - fh * 0.095;
  const chinRx = fw * 0.2;
  const chinRy = fh * 0.075;

  const zones: ZoneEllipse[] = [
    { key: "forehead", label: "Forehead", cx: foreheadCx, cy: foreheadCy, rx: foreheadRx, ry: foreheadRy },
    { key: "nose", label: "Nose", cx: noseCx, cy: noseCy, rx: noseRx, ry: noseRy },
    { key: "cheeks", label: "Left cheek", cx: cheekL.x, cy: cheekCy, rx: cheekRx, ry: cheekRy },
    { key: "cheeks", label: "Right cheek", cx: cheekR.x, cy: cheekCy, rx: cheekRx, ry: cheekRy },
    { key: "chin", label: "Chin", cx: chinCx, cy: chinCy, rx: chinRx, ry: chinRy },
  ];
  return zones.filter((z) => Number.isFinite(z.cx) && Number.isFinite(z.cy) && z.rx > 4 && z.ry > 4);
}

type Sampled = { r: number; g: number; b: number; count: number };

function sampleEllipse(data: ImageData, zone: ZoneEllipse): Sampled {
  const { data: px, width, height } = data;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const x0 = Math.max(0, Math.floor(zone.cx - zone.rx));
  const x1 = Math.min(width - 1, Math.ceil(zone.cx + zone.rx));
  const y0 = Math.max(0, Math.floor(zone.cy - zone.ry));
  const y1 = Math.min(height - 1, Math.ceil(zone.cy + zone.ry));
  const step = Math.max(1, Math.round(Math.min(zone.rx, zone.ry) / 14));
  for (let y = y0; y <= y1; y += step) {
    for (let x = x0; x <= x1; x += step) {
      const dx = (x - zone.cx) / zone.rx;
      const dy = (y - zone.cy) / zone.ry;
      if (dx * dx + dy * dy > 1) continue;
      const idx = (y * width + x) * 4;
      r += px[idx];
      g += px[idx + 1];
      b += px[idx + 2];
      count += 1;
    }
  }
  if (!count) return { r: 0, g: 0, b: 0, count: 0 };
  return { r: r / count, g: g / count, b: b / count, count };
}

function filterSkinLike(data: ImageData, zones: ZoneEllipse[]): Sampled {
  // Averaging out-of-ellipse pixels (hair, background) keeps the tone estimate stable.
  const samples = zones.map((z) => sampleEllipse(data, z)).filter((s) => s.count > 0);
  if (!samples.length) return { r: 0, g: 0, b: 0, count: 0 };
  const total = samples.reduce((s, v) => s + v.count, 0);
  return {
    r: samples.reduce((s, v) => s + v.r * v.count, 0) / total,
    g: samples.reduce((s, v) => s + v.g * v.count, 0) / total,
    b: samples.reduce((s, v) => s + v.b * v.count, 0) / total,
    count: total,
  };
}

/**
 * Analyse a loaded image (already resized) and produce landmarks, zone ellipses and the cheek skin tone.
 * Returns faceDetected=false with a friendly message when no clear face is found.
 */
export async function analyzeFaceImage(image: HTMLImageElement | HTMLCanvasElement, width: number, height: number): Promise<FacePreview> {
  const empty: FacePreview = {
    faceDetected: false,
    width,
    height,
    landmarks: null,
    zones: [],
    skinTone: null,
    message: "We couldn't find a clear face. Face the camera in good light with your whole face in frame.",
  };

  let landmarker: FaceLandmarker;
  try {
    landmarker = await loadFaceLandmarker();
  } catch {
    return { ...empty, message: "The on-device face model couldn't load. You can still run the analysis — the server will read your photo." };
  }

  let result;
  try {
    result = landmarker.detect(image);
  } catch {
    return { ...empty, message: "Face detection failed on this image. Try another well-lit, front-facing photo." };
  }

  const raw = result.faceLandmarks?.[0];
  if (!raw || raw.length < 400) return empty;

  const pts: Point[] = raw.map((lm) => ({ x: lm.x * width, y: lm.y * height }));
  const zones = buildZones(pts);
  if (!zones.length) return empty;

  // Reject tiny / off-frame faces.
  const faceHeightPx = Math.abs(pts[152].y - pts[10].y);
  const faceWidthPx = Math.abs(pts[454].x - pts[234].x);
  if (faceHeightPx < height * 0.16 || faceWidthPx < width * 0.12) {
    return { ...empty, message: "Your face looks a bit far away. Move closer (or crop tighter) so the face fills most of the frame." };
  }

  let skinTone: SkinToneInfo | null = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(image, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height);
      // Prefer the cheek samples for tone; they are less affected by shine than the T-zone.
      const cheekZones = zones.filter((z) => z.key === "cheeks");
      const sample = filterSkinLike(data, cheekZones);
      if (sample.count > 0) {
        const { r, g, b } = sample;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        skinTone = {
          hex: toHex(r, g, b),
          undertone: classifyUndertone(r, g, b),
          shadeCategory: classifyDepth(lum),
        };
      }
    }
  } catch {
    // Canvas can be tainted only for cross-origin images; local files/camera are safe.
  }

  return {
    faceDetected: true,
    width,
    height,
    landmarks: pts,
    zones,
    skinTone,
    message: "Face detected. Check the zone overlay, then run your analysis.",
  };
}

const ZONE_COLORS: Record<ZoneKey, { stroke: string; fill: string }> = {
  forehead: { stroke: "#e07a5f", fill: "rgba(224,122,95,0.16)" },
  nose: { stroke: "#e9b44c", fill: "rgba(233,180,76,0.18)" },
  cheeks: { stroke: "#5b8fd1", fill: "rgba(91,143,209,0.15)" },
  chin: { stroke: "#7fa99b", fill: "rgba(127,169,155,0.2)" },
};

/** Draw the uploaded face + zone ellipses onto a visible canvas. */
export function drawFacePreview(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement | HTMLCanvasElement,
  preview: FacePreview | null,
  displayWidth: number,
  displayHeight: number
) {
  const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  canvas.width = Math.round(displayWidth * dpr);
  canvas.height = Math.round(displayHeight * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, displayWidth, displayHeight);
  ctx.drawImage(image, 0, 0, displayWidth, displayHeight);

  if (!preview?.faceDetected || !preview.zones.length) return;
  const sx = displayWidth / preview.width;
  const sy = displayHeight / preview.height;

  for (const zone of preview.zones) {
    const palette = ZONE_COLORS[zone.key];
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(zone.cx * sx, zone.cy * sy, zone.rx * sx, zone.ry * sy, 0, 0, Math.PI * 2);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = palette.stroke;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();

    // Pill label above (or below for the forehead) the ellipse.
    const label = zone.key === "cheeks" && /Left|Right/.test(zone.label) ? (zone.label === "Left cheek" ? "Cheek" : "") : zone.label;
    if (!label) continue;
    const cx = zone.cx * sx;
    const topY = (zone.cy - zone.ry) * sy;
    const ly = zone.key === "forehead" ? Math.min(displayHeight - 8, (zone.cy + zone.ry) * sy + 12) : Math.max(12, topY - 9);
    ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 14;
    const pillX = Math.max(4, Math.min(displayWidth - pillW - 4, cx - pillW / 2));
    ctx.fillStyle = "rgba(10, 44, 36, 0.82)";
    roundRect(ctx, pillX, ly - 9, pillW, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(label, pillX + 7, ly + 0.5);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Load a File/Blob into an HTMLImageElement. */
export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image. Try a JPG or PNG photo."));
    };
    img.src = url;
  });
}

/** Resize any image source to a sensible analysis size (longest edge <= maxEdge) and return a JPEG blob + object URL. */
export async function normalizeImage(
  source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  maxEdge = 1024
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  const blob = await (await fetch(dataUrl)).blob();
  return { blob, dataUrl, width, height };
}
