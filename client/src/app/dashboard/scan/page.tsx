"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  Check,
  Image as ImageIcon,
  Info,
  Loader2,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiClientError } from "@/lib/api";
import {
  analyzeFaceImage,
  drawFacePreview,
  loadFaceLandmarker,
  loadImageFromBlob,
  normalizeImage,
  type FacePreview,
} from "@/lib/face-analysis";
import { findShades } from "@/lib/shade-finder";
import type { Scan } from "@/lib/types";
import { cn } from "@/lib/utils";

type PreparedSource = { blob: Blob; img: HTMLImageElement; width: number; height: number };
type PreviewData = { dataUrl: string; width: number; height: number };

const MAX_FILE_BYTES = 12 * 1024 * 1024;

const TIPS = [
  { icon: Sun, title: "Face a window or soft daylight", body: "Avoid harsh overhead bulbs or strong yellow light — they change how your skin tone reads." },
  { icon: Sparkles, title: "Bare skin, no makeup or filters", body: "Cleanse gently, remove makeup, and switch off beauty filters. We want the real you." },
  { icon: Camera, title: "Hold the camera at eye level", body: "Look straight ahead with a relaxed face and keep hair away from your forehead." },
  { icon: ShieldCheck, title: "Remove glasses & tie hair back", body: "Both can confuse the forehead and cheek zone mapping." },
];

const ANALYZE_STEPS = [
  "Mapping 478 facial landmarks…",
  "Sampling cheek tone & undertone…",
  "Reading forehead, nose, cheeks & chin…",
  "Scoring oiliness, dryness & congestion…",
  "Drafting your personalised 4-week outlook…",
];

function isHeic(file: File) {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

export default function ScanPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [mode, setMode] = React.useState<"upload" | "camera">("upload");
  const [dragOver, setDragOver] = React.useState(false);
  const [prepLoading, setPrepLoading] = React.useState(false);
  const [prepError, setPrepError] = React.useState<string | null>(null);
  const [previewData, setPreviewData] = React.useState<PreviewData | null>(null);
  const [preview, setPreview] = React.useState<FacePreview | null>(null);
  const [modelState, setModelState] = React.useState<"loading" | "ready" | "error">("loading");
  const [prepKey, setPrepKey] = React.useState(0);

  const [cameraState, setCameraState] = React.useState<"off" | "starting" | "on" | "error">("off");
  const [cameraError, setCameraError] = React.useState<string | null>(null);

  const [analyzing, setAnalyzing] = React.useState(false);
  const [stepIndex, setStepIndex] = React.useState(0);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const sourceRef = React.useRef<PreparedSource | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const frameRef = React.useRef<HTMLDivElement | null>(null);
  const runIdRef = React.useRef(0);
  const preparingRef = React.useRef(false);

  /* Preload the face landmark model so the first photo feels instant. */
  React.useEffect(() => {
    let alive = true;
    loadFaceLandmarker()
      .then(() => alive && setModelState("ready"))
      .catch(() => alive && setModelState("error"));
    return () => {
      alive = false;
    };
  }, []);

  /* Progress copy while the server analyses. */
  React.useEffect(() => {
    if (!analyzing) {
      setStepIndex(0);
      return;
    }
    const id = window.setInterval(() => setStepIndex((i) => Math.min(ANALYZE_STEPS.length - 1, i + 1)), 1600);
    return () => window.clearInterval(id);
  }, [analyzing]);

  const stopCamera = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState("off");
  }, []);

  React.useEffect(() => () => stopCamera(), [stopCamera]);

  /* Draw the photo + landmark overlay whenever the source or container size changes. */
  React.useEffect(() => {
    const source = sourceRef.current;
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!source || !canvas || !frame) return;

    const draw = () => {
      const containerW = Math.max(200, frame.clientWidth);
      const aspect = source.width / source.height;
      let dw = containerW;
      let dh = dw / aspect;
      const maxH = Math.min(560, Math.max(340, window.innerHeight * 0.62));
      if (dh > maxH) {
        dh = maxH;
        dw = dh * aspect;
      }
      drawFacePreview(canvas, source.img, preview, dw, dh);
      canvas.style.width = `${dw}px`;
      canvas.style.height = `${dh}px`;
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(frame);
    window.addEventListener("resize", draw);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [previewData, preview, prepKey]);

  async function handlePreparedBlob(blob: Blob) {
    const runId = ++runIdRef.current;
    preparingRef.current = true;
    setPrepLoading(true);
    setPrepError(null);
    setPreview(null);
    try {
      const img0 = await loadImageFromBlob(blob);
      const normalized = await normalizeImage(img0, img0.naturalWidth, img0.naturalHeight, 1024);
      if (runId !== runIdRef.current) return;

      const img = await loadImageFromBlob(normalized.blob);
      sourceRef.current = { blob: normalized.blob, img, width: normalized.width, height: normalized.height };
      setPreviewData({ dataUrl: normalized.dataUrl, width: normalized.width, height: normalized.height });
      setPrepKey((k) => k + 1);
      setPrepLoading(false);

      // On-device landmark preview (does not block the user from analysing).
      const result = await analyzeFaceImage(img, normalized.width, normalized.height);
      if (runId !== runIdRef.current) return;
      setPreview(result);
    } catch (err) {
      if (runId !== runIdRef.current) return;
      setPrepLoading(false);
      setPrepError(err instanceof Error ? err.message : "Could not read that image. Try another photo.");
    } finally {
      if (runId === runIdRef.current) preparingRef.current = false;
    }
  }

  async function onFile(file: File | undefined | null) {
    if (!file) return;
    if (!file.type.startsWith("image/") && !isHeic(file)) {
      setPrepError("Please choose an image file (JPG, PNG or WEBP).");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setPrepError("That photo is larger than 12 MB. Please pick a smaller one or take a screenshot of it.");
      return;
    }
    if (isHeic(file) && !/image\/(jpeg|png|webp)/.test(file.type)) {
      setPrepError("HEIC photos from iPhone may not open in every browser. In Photos, share/export it as JPEG, or take a photo with the camera option.");
      return;
    }
    stopCamera();
    await handlePreparedBlob(file);
  }

  async function startCamera() {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraState("error");
      setCameraError("This browser doesn't allow camera access here. Use the Upload photo tab instead.");
      return;
    }
    setCameraState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraState("on");
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setCameraState("error");
      setCameraError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Camera permission was blocked. Allow camera access in your browser settings, or upload a photo instead."
          : name === "NotFoundError"
            ? "No camera was found on this device. Upload a photo instead."
            : "Couldn't start the camera. Close other apps using it, or upload a photo instead."
      );
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setCameraError("The camera is still warming up — give it a second and try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Couldn't capture that frame. Please try again.");
          return;
        }
        stopCamera();
        setMode("upload");
        void handlePreparedBlob(blob);
      },
      "image/jpeg",
      0.92
    );
  }

  function resetSource() {
    runIdRef.current += 1;
    sourceRef.current = null;
    setPreviewData(null);
    setPreview(null);
    setPrepError(null);
    setPrepLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function runAnalysis() {
    const source = sourceRef.current;
    if (!source || analyzing) return;
    if (preparingRef.current || prepLoading) {
      toast.message("Still reading your photo — one moment.");
      return;
    }
    setAnalyzing(true);
    try {
      const form = new FormData();
      form.append("image", new File([source.blob], "selfie.jpg", { type: "image/jpeg" }));
      if (preview?.skinTone) form.append("skinTone", JSON.stringify(preview.skinTone));
      const data = await apiFetch<{ scan: Scan }>("/scans/analyze", { method: "POST", formData: form });
      toast.success("Your skin report is ready!");
      router.push(`/dashboard/scan/${data.scan._id}`);
    } catch (err) {
      setAnalyzing(false);
      toast.error(err instanceof ApiClientError ? err.message : "The analysis failed. Please try again.");
    }
  }

  const shade = preview?.skinTone ? findShades(preview.skinTone) : null;
  const faceOk = !!preview?.faceDetected;
  const modelLoading = modelState === "loading";

  return (
    <div className="space-y-6">
      {/* Intro row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Face-zone analysis</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Let&apos;s read your skin, zone by zone.
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            One clear, front-facing photo in natural light. We map your forehead, nose, cheeks and chin, sample your cheek tone on-device, and add hair &amp; beard insights.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-white/70">
            <Sparkles className="size-3 text-accent" /> {user?.skinType ? `${user.skinType} skin on profile` : "Skin type not set"}
          </Badge>
          <Badge variant="outline" className="bg-white/70">
            <ShieldCheck className="size-3 text-primary" /> Private to your account
          </Badge>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        {/* Capture / preview card */}
        <Card className="relative overflow-hidden bg-white">
          {/* Analyzing overlay */}
          {analyzing && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-cream/92 p-6 text-center backdrop-blur-sm">
              <div className="relative grid size-20 place-items-center">
                <span className="absolute inset-0 rounded-full border-2 border-primary/15" />
                <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent" />
                <ScanFace className="size-8 text-primary" />
              </div>
              <div>
                <h3 className="font-display text-[24px] font-semibold text-ink">Reading your skin…</h3>
                <p className="mt-2 flex items-center justify-center gap-2 text-[14px] font-medium text-primary">
                  <Loader2 className="size-4 animate-spin" /> {ANALYZE_STEPS[stepIndex]}
                </p>
                <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
                  We&apos;re scoring each zone and writing your plan. This usually takes 5–10 seconds, and up to 40 seconds when AI is busy.
                </p>
              </div>
              <div className="h-1.5 w-56 overflow-hidden rounded-full bg-secondary">
                <div className="shimmer h-full w-full rounded-full bg-primary/70" />
              </div>
            </div>
          )}

          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full border border-border bg-cream p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("upload");
                    stopCamera();
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-all",
                    mode === "upload" ? "bg-primary text-primary-foreground shadow-sm" : "text-ink/60 hover:text-ink"
                  )}
                >
                  <Upload className="size-3.5" /> Upload photo
                </button>
                <button
                  type="button"
                  onClick={() => setMode("camera")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-all",
                    mode === "camera" ? "bg-primary text-primary-foreground shadow-sm" : "text-ink/60 hover:text-ink"
                  )}
                >
                  <Video className="size-3.5" /> Use camera
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
                {modelLoading ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin text-accent" /> Loading face landmark model…
                  </>
                ) : modelState === "ready" ? (
                  <>
                    <span className="size-1.5 rounded-full bg-sage" /> On-device landmarks ready
                  </>
                ) : (
                  <>
                    <Info className="size-3.5 text-accent" /> Landmark preview unavailable — analysis still works
                  </>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void onFile(file);
              }}
            />

            {/* Preview state */}
            {previewData ? (
              <div className="space-y-4">
                <div ref={frameRef} className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-3xl border border-border bg-[#f3efe7] p-2">
                  <canvas ref={canvasRef} className="block max-w-full rounded-[20px] shadow-soft" aria-label="Your photo with face-zone overlay" />
                  {prepLoading && (
                    <div className="absolute inset-0 grid place-items-center rounded-3xl bg-white/70 backdrop-blur-sm">
                      <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-primary shadow-soft">
                        <Loader2 className="size-4 animate-spin" /> Detecting face landmarks…
                      </span>
                    </div>
                  )}
                  {!prepLoading && preview && (
                    <div className="absolute left-4 top-4 right-4 flex justify-start">
                      <span
                        className={cn(
                          "inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold shadow-sm backdrop-blur",
                          faceOk ? "bg-white/92 text-primary" : "bg-[#fff6f4]/95 text-[#a1362f]"
                        )}
                      >
                        {faceOk ? <Check className="size-3.5 shrink-0" /> : <AlertCircle className="size-3.5 shrink-0" />}
                        <span className="truncate">{preview.message}</span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={runAnalysis} size="lg" className="h-12 flex-1 px-6 sm:flex-none" disabled={prepLoading}>
                    <ScanFace className="size-4" /> {faceOk ? "Analyze my skin" : "Analyze anyway"}
                  </Button>
                  <Button variant="outline" size="lg" className="h-12 bg-white px-5" onClick={() => fileInputRef.current?.click()} disabled={prepLoading}>
                    <ImageIcon className="size-4" /> Choose another
                  </Button>
                  <Button variant="ghost" size="lg" className="h-12 px-4 text-muted-foreground" onClick={resetSource}>
                    <X className="size-4" /> Remove
                  </Button>
                </div>
                {!faceOk && preview && (
                  <p className="rounded-2xl border border-[#f3d9b5] bg-[#fdf6ea] px-4 py-3 text-[12.5px] leading-relaxed text-[#7c5a17]">
                    Tip: a closer, evenly lit photo makes the report much more accurate. You can still continue — your on-device skin tone will be estimated by the server.
                  </p>
                )}
                {prepError && (
                  <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                    {prepError}
                  </p>
                )}
              </div>
            ) : mode === "upload" ? (
              <div className="space-y-4">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => !prepLoading && fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !prepLoading) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    void onFile(e.dataTransfer.files?.[0]);
                  }}
                  className={cn(
                    "relative flex min-h-[340px] cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed px-6 py-12 text-center transition-all",
                    dragOver ? "border-primary bg-pine-soft/70" : "border-[#d8cfbf] bg-cream/70 hover:border-primary/50 hover:bg-pine-soft/40",
                    prepLoading && "pointer-events-none opacity-80"
                  )}
                >
                  {prepLoading ? (
                    <>
                      <Loader2 className="size-9 animate-spin text-primary" />
                      <div>
                        <p className="text-[15px] font-semibold text-ink">Reading your photo…</p>
                        <p className="mt-1 text-[12.5px] text-muted-foreground">Detecting your face and marking the four zones</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="relative grid size-16 place-items-center rounded-3xl bg-white text-primary shadow-soft">
                        <Upload className="size-7" />
                        <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-accent text-white">
                          <Camera className="size-3" />
                        </span>
                      </span>
                      <div>
                        <p className="text-[16px] font-semibold text-ink">Drop your selfie here, or click to browse</p>
                        <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                          JPG, PNG or WEBP up to 12 MB. A front-facing photo in natural light works best — no makeup, hair tied back.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-[13px] font-semibold text-primary-foreground shadow-sm">
                        <ImageIcon className="size-4" /> Choose a photo
                      </span>
                    </>
                  )}
                </div>
                {prepError && (
                  <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                    {prepError}
                  </p>
                )}
              </div>
            ) : (
              /* Camera tab */
              <div className="space-y-4">
                <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-3xl border border-border bg-[#14211c]">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={cn("h-[380px] w-full -scale-x-100 object-cover sm:h-[420px]", cameraState !== "on" && "hidden")}
                  />
                  {cameraState !== "on" && (
                    <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
                      <span className="grid size-16 place-items-center rounded-3xl bg-white/10 text-white">
                        {cameraState === "starting" ? <Loader2 className="size-7 animate-spin" /> : <Video className="size-7" />}
                      </span>
                      {cameraState === "error" ? (
                        <>
                          <p className="max-w-sm text-[13.5px] leading-relaxed text-[#ffd9d2]">{cameraError}</p>
                          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                            <Upload className="size-4" /> Upload a photo instead
                          </Button>
                        </>
                      ) : (
                        <>
                          <div>
                            <p className="text-[15px] font-semibold text-white">
                              {cameraState === "starting" ? "Starting your camera…" : "Take a live selfie"}
                            </p>
                            <p className="mx-auto mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-white/60">
                              Nothing is recorded or saved until you press capture and then analyze. Face a window for the best light.
                            </p>
                          </div>
                          <Button onClick={startCamera} disabled={cameraState === "starting"} className="bg-white text-primary hover:bg-white/90">
                            <Video className="size-4" /> Start camera
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                  {cameraState === "on" && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-center pb-4">
                      <span className="rounded-full bg-black/55 px-3 py-1.5 text-[11.5px] font-medium text-white backdrop-blur">
                        Centre your face inside the frame, look straight ahead
                      </span>
                    </div>
                  )}
                </div>
                {prepError && (
                  <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                    {prepError}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button onClick={capturePhoto} size="lg" className="h-12 flex-1 px-6" disabled={cameraState !== "on"}>
                    <Camera className="size-4" /> Capture photo
                  </Button>
                  {cameraState === "on" && (
                    <Button onClick={stopCamera} variant="outline" size="lg" className="h-12 bg-white px-5">
                      <X className="size-4" /> Stop camera
                    </Button>
                  )}
                </div>
                <p className="flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  Camera access needs permission. If your browser blocks it, use &quot;Upload photo&quot; — the results are identical.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Side column */}
        <div className="space-y-5">
          {/* On-device skin tone */}
          <Card className="overflow-hidden bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-apricot-soft text-[#a6502f]">
                  <Sparkles className="size-3.5" />
                </span>
                Skin tone &amp; shade preview
              </CardTitle>
              <CardDescription>Sampled from your cheeks on this device. This exact tone is sent with your scan.</CardDescription>
            </CardHeader>
            <CardContent>
              {shade && preview?.skinTone ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-cream p-4">
                    <span
                      className="size-16 shrink-0 rounded-2xl border-4 border-white shadow-soft"
                      style={{ background: preview.skinTone.hex }}
                      aria-label={`Skin tone swatch ${preview.skinTone.hex}`}
                    />
                    <div className="min-w-0">
                      <p className="font-display text-[22px] font-semibold leading-none text-ink">
                        {preview.skinTone.shadeCategory} <span className="text-muted-foreground/50">·</span> {shade.undertoneLabel}
                      </p>
                      <p className="mt-1.5 font-mono text-[12px] text-muted-foreground">{preview.skinTone.hex}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge variant="sage" className="capitalize">{preview.skinTone.undertone} undertone</Badge>
                        <Badge variant="honey">{preview.skinTone.shadeCategory} depth</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {shade.picks.slice(0, 2).map((pick) => (
                      <div key={pick.type} className="rounded-2xl border border-border/70 bg-white px-4 py-3">
                        <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-accent">{pick.type}</p>
                        <p className="mt-0.5 text-[13.5px] font-semibold text-ink">{pick.shade}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                    Full shade families, try-on tips and tinted sunscreen picks appear in your report. Indicative only — always swatch in daylight.
                  </p>
                </div>
              ) : preview && !faceOk ? (
                <div className="rounded-2xl border border-[#f3d9b5] bg-[#fdf6ea] p-4 text-[13px] leading-relaxed text-[#7c5a17]">
                  No skin tone was sampled because a face wasn&apos;t clearly detected. You can still analyze the photo — the server will estimate your tone and shade family.
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-cream/70 px-4 py-8 text-center">
                  <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-white text-muted-foreground shadow-xs">
                    <Sparkles className="size-5" />
                  </span>
                  <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
                    Add a photo and we&apos;ll sample your cheek tone here — hex shade, undertone and depth — before you even hit analyze.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Photo tips */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle>For your most accurate scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {TIPS.map((tip) => (
                <div key={tip.title} className="flex gap-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-pine-soft text-primary">
                    <tip.icon className="size-4" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold leading-snug text-ink">{tip.title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{tip.body}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* What you get */}
          <Card className="border-primary/15 bg-primary text-primary-foreground">
            <CardContent className="space-y-3 p-6">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-honey">
                <RefreshCw className="size-3.5" /> In your report
              </p>
              <ul className="space-y-2 text-[13.5px] text-white/85">
                {[
                  "Oiliness, dryness & acne scores for 4 zones",
                  "Hair type, dandruff risk & beard patchiness tips",
                  "Undertone + foundation, tinted sunscreen & concealer shades",
                  "Summary, top concerns and an AM/PM 4-week outlook",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-white/15">
                      <Check className="size-2.5" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      {modelLoading && !previewData && (
        <p className="flex items-center justify-center gap-2 text-center text-[12px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" /> Preparing on-device face landmarks (first load only) — you can pick a photo right away.
        </p>
      )}
    </div>
  );
}
