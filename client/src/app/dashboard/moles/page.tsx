"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Image as ImageIcon,
  Info,
  Loader2,
  MapPin,
  Ruler,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError, resolveImageUrl } from "@/lib/api";
import type { MoleAlertLevel, MoleLog } from "@/lib/types";
import { aiSourceLabel, cn, formatDate, timeAgo } from "@/lib/utils";

const DEFAULT_DISCLAIMER = "Not a medical diagnosis — consult a dermatologist.";

const LOCATIONS = [
  "Left cheek",
  "Right cheek",
  "Forehead",
  "Nose",
  "Chin",
  "Neck",
  "Left shoulder",
  "Right shoulder",
  "Chest",
  "Upper back",
  "Left forearm",
  "Right forearm",
  "Left hand",
  "Right hand",
  "Left leg",
  "Right leg",
  "Scalp",
];

const OTHER = "__other__";
const MAX_FILE_BYTES = 12 * 1024 * 1024;

const ALERT_META: Record<
  MoleAlertLevel,
  {
    label: string;
    title: string;
    hint: string;
    wrap: string;
    iconWrap: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  baseline: {
    label: "Baseline",
    title: "Baseline saved for this spot",
    hint: "This is the first photo for this location. Future photos of the same spot will be compared against it.",
    wrap: "border-[#cfe3da] bg-[#f2f9f5]",
    iconWrap: "bg-primary text-primary-foreground",
    badge: "bg-pine-soft text-primary border-transparent",
    icon: ShieldCheck,
  },
  none: {
    label: "Stable",
    title: "No meaningful change detected",
    hint: "Relative area and border shape look consistent with your previous photo. Keep checking monthly.",
    wrap: "border-[#cfe3da] bg-[#f2f9f5]",
    iconWrap: "bg-[#2f7d68] text-white",
    badge: "bg-pine-soft text-primary border-transparent",
    icon: CheckCircle2,
  },
  watch: {
    label: "Watch",
    title: "Worth keeping a closer eye on",
    hint: "A modest shift was measured since your last photo. Re-check in consistent lighting in 2–4 weeks; if it keeps changing, book a dermatologist.",
    wrap: "border-[#f0dfb8] bg-[#fffbf2]",
    iconWrap: "bg-honey text-white",
    badge: "bg-honey-soft text-[#8a6216] border-transparent",
    icon: Eye,
  },
  alert: {
    label: "Review",
    title: "Flagged for dermatologist review",
    hint: "The measured change is significant. This is a screening flag, not a diagnosis — please have a dermatologist examine this spot.",
    wrap: "border-[#f1c9c3] bg-[#fff6f4]",
    iconWrap: "bg-[#c9523f] text-white",
    badge: "bg-[#fbe5e2] text-[#a1362f] border-transparent",
    icon: ShieldAlert,
  },
};

const ABCDE = [
  { letter: "A", name: "Asymmetry", body: "One half doesn't match the other." },
  { letter: "B", name: "Border", body: "Ragged, notched or blurred edges." },
  { letter: "C", name: "Colour", body: "Multiple shades of brown, black, red or white." },
  { letter: "D", name: "Diameter", body: "Wider than 6 mm (a pencil eraser)." },
  { letter: "E", name: "Evolving", body: "Size, shape, colour or symptoms changing over time." },
];

function formatSigned(value: number | null | undefined, suffix = "") {
  if (value === null || value === undefined) return "—";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}${suffix}`;
}

function MetricRow({
  label,
  value,
  display,
  hint,
  tone,
}: {
  label: string;
  value: number;
  display: string;
  hint?: string;
  tone: "pine" | "honey" | "accent" | "blue";
}) {
  const bar =
    tone === "pine" ? "bg-primary" : tone === "honey" ? "bg-honey" : tone === "accent" ? "bg-accent" : "bg-[#5b8fd1]";
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
        <span className="font-medium text-ink/70">{label}</span>
        <span className="font-bold tabular-nums text-ink">{display}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.max(3, Math.min(100, value))}%` }} />
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function AlertBadge({ level }: { level: MoleAlertLevel }) {
  const meta = ALERT_META[level] ?? ALERT_META.baseline;
  return (
    <Badge variant="outline" className={cn("shrink-0 gap-1", meta.badge)}>
      <meta.icon className="size-3" /> {meta.label}
    </Badge>
  );
}

export default function MolesPage() {
  const [logs, setLogs] = React.useState<MoleLog[] | null>(null);
  const [disclaimer, setDisclaimer] = React.useState(DEFAULT_DISCLAIMER);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  // Form
  const [locationChoice, setLocationChoice] = React.useState<string>("Left cheek");
  const [customLocation, setCustomLocation] = React.useState("");
  const [diameter, setDiameter] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Selected log shown in the result panel
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = React.useState<MoleLog | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    setLoadError(null);
    apiFetch<{ logs: MoleLog[]; disclaimer: string }>("/moles")
      .then((res) => {
        if (!alive) return;
        setLogs(res.logs);
        if (res.disclaimer) setDisclaimer(res.disclaimer);
      })
      .catch((err) => {
        if (!alive) return;
        setLoadError(err instanceof ApiClientError ? err.message : "Could not load your mole tracker history.");
        setLogs([]);
      });
    return () => {
      alive = false;
    };
  }, [refreshTick]);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const finalLocation = (locationChoice === OTHER ? customLocation : locationChoice).replace(/\s+/g, " ").trim();
  const selectedLog = React.useMemo(() => {
    if (!logs || !logs.length) return null;
    return logs.find((l) => l._id === selectedId) ?? logs[0];
  }, [logs, selectedId]);

  const locationGroups = React.useMemo(() => {
    const map = new Map<string, MoleLog[]>();
    for (const log of logs ?? []) {
      const key = log.bodyLocation.toLowerCase();
      const list = map.get(key) ?? [];
      list.push(log);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([, list]) => ({ location: list[0].bodyLocation, logs: list }));
  }, [logs]);

  function attachFile(next: File | null | undefined) {
    if (!next) return;
    if (!next.type.startsWith("image/") && !/\.(jpe?g|png|webp)$/i.test(next.name)) {
      setFormError("Please choose a photo (JPG, PNG or WEBP).");
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      setFormError("That photo is larger than 12 MB. Try a smaller photo or a screenshot of it.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    setFormError(null);
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!file) {
      setFormError("Add a clear, close-up photo of the mole or spot first.");
      return;
    }
    if (finalLocation.length < 2) {
      setFormError("Tell us where on the body this spot is (at least 2 characters).");
      return;
    }
    if (diameter.trim() !== "") {
      const value = Number(diameter);
      if (!Number.isFinite(value) || value < 0.5 || value > 60) {
        setFormError("Estimated diameter should be between 0.5 and 60 mm. Leave it blank if you're not sure.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("image", file);
      form.append("bodyLocation", finalLocation);
      form.append("notes", notes.trim());
      if (diameter.trim() !== "") form.append("estimatedDiameterMm", diameter.trim());
      const res = await apiFetch<{ log: MoleLog; disclaimer: string }>("/moles", { method: "POST", formData: form });
      setLogs((prev) => [res.log, ...(prev ?? [])]);
      setSelectedId(res.log._id);
      if (res.disclaimer) setDisclaimer(res.disclaimer);
      clearFile();
      setDiameter("");
      setNotes("");
      // Keep the body location so follow-up photos of the same spot are compared automatically.
      toast.success(
        res.log.comparison.alertLevel === "baseline"
          ? `${res.log.bodyLocation} baseline saved. Future photos of this spot will be compared automatically.`
          : res.log.comparison.alertLevel === "alert"
            ? "Photo analysed — a change was flagged. Please read the note below."
            : res.log.comparison.alertLevel === "watch"
              ? "Photo analysed — a small change is worth watching."
              : "Photo analysed — no meaningful change from last time."
      );
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : "Could not analyse that photo. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/moles/${deleteTarget._id}`, { method: "DELETE" });
      setLogs((prev) => (prev ?? []).filter((l) => l._id !== deleteTarget._id));
      if (selectedId === deleteTarget._id) setSelectedId(null);
      toast.success("Mole log deleted.");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not delete that log. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const loading = logs === null;
  const selectedMeta = selectedLog ? ALERT_META[selectedLog.comparison.alertLevel] ?? ALERT_META.baseline : null;

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Mole &amp; spot tracker</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Keep an eye on a spot, calmly and clearly.
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Photograph the same mole every few weeks in similar light. We measure its relative size, border and symmetry, compare it with your previous photo of that spot, and flag changes worth showing a dermatologist.
          </p>
        </div>
        <Badge variant="outline" className="self-start bg-white/70 lg:self-auto">
          <Sparkles className="size-3 text-accent" /> Pixel comparison, not a diagnosis
        </Badge>
      </div>

      {/* Prominent disclaimer */}
      <div className="flex items-start gap-3.5 rounded-3xl border border-[#f0dfb8] bg-[#fffaf0] px-5 py-4 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-honey-soft text-[#8a6216]">
          <AlertTriangle className="size-5" />
        </span>
        <div>
          <p className="text-[14px] font-bold text-ink">Screening aid only — not a medical diagnosis</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink/75">
            This tool measures pixels in your photos; it cannot diagnose melanoma or any skin condition. {disclaimer} See a dermatologist promptly if a spot is new, changing, itching, bleeding, or shows any <strong className="font-semibold">ABCDE</strong> signs.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-[13.5px] font-medium text-[#a1362f]">{loadError}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={() => setRefreshTick((t) => t + 1)}>
            Try again
          </Button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[430px_1fr]">
        {/* Upload form */}
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                <Camera className="size-3.5" />
              </span>
              Log a mole photo
            </CardTitle>
            <CardDescription>
              Use the same spot name every time (e.g. “Left cheek”) so photos are compared automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                className="hidden"
                onChange={(e) => attachFile(e.target.files?.[0])}
              />

              {/* Photo picker / preview */}
              {previewUrl ? (
                <div className="relative overflow-hidden rounded-3xl border border-border bg-[#f3efe7]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Selected mole photo preview" className="max-h-[280px] w-full object-contain" />
                  <button
                    type="button"
                    onClick={clearFile}
                    aria-label="Remove selected photo"
                    className="absolute right-3 top-3 grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-ink shadow-soft transition-colors hover:bg-[#fbe5e2] hover:text-destructive"
                  >
                    <X className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-3 left-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11.5px] font-semibold text-primary shadow-soft"
                  >
                    <ImageIcon className="size-3.5" /> Change photo
                  </button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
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
                    attachFile(e.dataTransfer.files?.[0]);
                  }}
                  className={cn(
                    "flex min-h-[190px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-dashed px-5 py-7 text-center transition-all",
                    dragOver ? "border-primary bg-pine-soft/70" : "border-[#d8cfbf] bg-cream/70 hover:border-primary/50 hover:bg-pine-soft/40"
                  )}
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-white text-primary shadow-soft">
                    <Upload className="size-5" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-ink">Drop a close-up photo, or click to pick one</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                      Fill the frame with the mole · even daylight · no flash · JPG/PNG up to 12 MB
                    </p>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mole-location" className="flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-primary" /> Body location
                  </Label>
                  <Select value={locationChoice} onValueChange={setLocationChoice}>
                    <SelectTrigger id="mole-location">
                      <SelectValue placeholder="Choose a spot" />
                    </SelectTrigger>
                    <SelectContent>
                      {LOCATIONS.map((loc) => (
                        <SelectItem key={loc} value={loc}>
                          {loc}
                        </SelectItem>
                      ))}
                      <SelectItem value={OTHER}>Other (type below)…</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mole-diameter" className="flex items-center gap-1.5">
                    <Ruler className="size-3.5 text-primary" /> Diameter in mm{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="mole-diameter"
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={60}
                    step={0.5}
                    value={diameter}
                    onChange={(e) => setDiameter(e.target.value)}
                    placeholder="e.g. 4"
                  />
                </div>
              </div>

              {locationChoice === OTHER && (
                <div className="space-y-1.5">
                  <Label htmlFor="mole-custom-location">Custom location</Label>
                  <Input
                    id="mole-custom-location"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="e.g. Left jawline, Back of right shoulder…"
                    maxLength={80}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="mole-notes">
                  Notes <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="mole-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Itchy since last week, or first time checking this spot after sun exposure…"
                  rows={2}
                  maxLength={500}
                  className="min-h-[68px]"
                />
              </div>

              {formError && (
                <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                  {formError}
                </p>
              )}

              <Button type="submit" size="lg" className="h-12 w-full" disabled={submitting || !file}>
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Measuring &amp; comparing your photo…
                  </>
                ) : (
                  <>
                    <ScanLine className="size-4" /> Analyse &amp; save photo
                  </>
                )}
              </Button>
              <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                Photos are stored privately to your account. Analysis usually takes a few seconds and up to 30 seconds when AI is busy.
              </p>
            </form>
          </CardContent>
        </Card>

        {/* Result panel */}
        <div className="space-y-5">
          {loading ? (
            <Card className="bg-white">
              <CardContent className="space-y-4 p-6">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-48 w-full rounded-3xl" />
                <Skeleton className="h-4 w-3/4" />
              </CardContent>
            </Card>
          ) : selectedLog && selectedMeta ? (
            <Card className="overflow-hidden border-primary/10 bg-white">
              <div className={cn("border-b px-6 py-5", selectedMeta.wrap)}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", selectedMeta.iconWrap)}>
                      <selectedMeta.icon className="size-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[22px] font-semibold leading-tight text-ink">{selectedMeta.title}</h3>
                        <AlertBadge level={selectedLog.comparison.alertLevel} />
                      </div>
                      <p className="mt-1 text-[13px] leading-relaxed text-ink/75">{selectedLog.comparison.message || selectedMeta.hint}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-white/70">
                    <Sparkles className="size-3 text-accent" /> {aiSourceLabel(selectedLog.aiSource)}
                  </Badge>
                </div>
              </div>

              <CardContent className="grid gap-6 p-6 lg:grid-cols-[290px_1fr]">
                {/* Photo */}
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-3xl border border-border bg-[#171f1b]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveImageUrl(selectedLog.imageUrl)}
                      alt={`Mole on ${selectedLog.bodyLocation}`}
                      className="aspect-square w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[11px] font-semibold text-primary backdrop-blur">
                      <MapPin className="size-3" /> {selectedLog.bodyLocation}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-cream/70 px-4 py-3">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink/75">
                      <Clock className="size-3.5 text-muted-foreground" /> {formatDate(selectedLog.createdAt)} · {timeAgo(selectedLog.createdAt)}
                    </p>
                    {selectedLog.estimatedDiameterMm !== undefined && selectedLog.estimatedDiameterMm !== null && (
                      <p className="mt-1 text-[11.5px] text-muted-foreground">
                        Your measurement: {selectedLog.estimatedDiameterMm} mm
                        {selectedLog.physicalAreaMm2 !== null && selectedLog.physicalAreaMm2 !== undefined
                          ? ` · approx. area ${selectedLog.physicalAreaMm2} mm²`
                          : ""}
                      </p>
                    )}
                    {selectedLog.notes && <p className="mt-1.5 text-[12px] leading-relaxed text-ink/70">“{selectedLog.notes}”</p>}
                  </div>
                </div>

                {/* Metrics */}
                <div className="space-y-5">
                  {!selectedLog.metrics.detected ? (
                    <div className="rounded-2xl border border-[#f0dfb8] bg-[#fffaf0] px-4 py-3.5 text-[13px] leading-relaxed text-[#7c5a17]">
                      No distinct dark spot was detected in this photo, so no measurements or comparison were made. Try a closer, sharper, evenly lit photo with the mole centred.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-border/80 bg-cream/50 px-4 py-3">
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Relative area</p>
                          <p className="mt-1 font-display text-[26px] font-semibold leading-none text-ink">
                            {selectedLog.metrics.areaPercent}
                            <span className="text-sm font-medium text-muted-foreground">% of frame</span>
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground">Equivalent diameter {selectedLog.metrics.equivalentDiameterPx} px</p>
                        </div>
                        <div className="rounded-2xl border border-border/80 bg-cream/50 px-4 py-3">
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Change vs previous</p>
                          {selectedLog.comparison.previousId ? (
                            <>
                              <p
                                className={cn(
                                  "mt-1 flex items-center gap-1 font-display text-[26px] font-semibold leading-none",
                                  (selectedLog.comparison.areaChangePct ?? 0) > 10
                                    ? "text-[#b5563f]"
                                    : (selectedLog.comparison.areaChangePct ?? 0) < -5
                                      ? "text-[#3f67a3]"
                                      : "text-primary"
                                )}
                              >
                                {(selectedLog.comparison.areaChangePct ?? 0) > 0 ? (
                                  <ArrowUpRight className="size-5" />
                                ) : (selectedLog.comparison.areaChangePct ?? 0) < 0 ? (
                                  <ArrowDownRight className="size-5" />
                                ) : null}
                                {formatSigned(selectedLog.comparison.areaChangePct, "%")}
                              </p>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                Border irregularity {formatSigned(selectedLog.comparison.irregularityDelta)} pts
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="mt-1 font-display text-[26px] font-semibold leading-none text-primary">Baseline</p>
                              <p className="mt-1 text-[11px] text-muted-foreground">First photo of this spot — nothing to compare yet.</p>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3.5 rounded-2xl border border-border/80 bg-white p-4">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Pixel measurements</p>
                        <MetricRow
                          label="Border irregularity"
                          value={selectedLog.metrics.borderIrregularity}
                          display={`${selectedLog.metrics.borderIrregularity} / 100`}
                          hint="0 = smooth and round, higher = more ragged or notched edge."
                          tone={selectedLog.metrics.borderIrregularity >= 65 ? "accent" : selectedLog.metrics.borderIrregularity >= 50 ? "honey" : "pine"}
                        />
                        <MetricRow
                          label="Asymmetry"
                          value={selectedLog.metrics.asymmetry}
                          display={`${selectedLog.metrics.asymmetry} / 100`}
                          hint="0 = mirror-image halves, higher = less symmetrical."
                          tone={selectedLog.metrics.asymmetry >= 45 ? "accent" : selectedLog.metrics.asymmetry >= 35 ? "honey" : "pine"}
                        />
                        <MetricRow
                          label="Circularity"
                          value={Math.round(selectedLog.metrics.circularity * 100)}
                          display={selectedLog.metrics.circularity.toFixed(2)}
                          hint="1.00 = a perfect circle; lower values mean a more elongated outline."
                          tone="blue"
                        />
                        <MetricRow
                          label="Detection confidence"
                          value={selectedLog.metrics.confidence}
                          display={`${selectedLog.metrics.confidence} / 100`}
                          tone={selectedLog.metrics.confidence >= 60 ? "pine" : "honey"}
                        />
                      </div>

                      <div className="rounded-2xl border border-[#cfe3da] bg-pine-soft/50 px-4 py-3.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                          <Stethoscope className="size-3.5" /> What this note means
                        </p>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/80">{selectedLog.aiSummary}</p>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-hero-glow overflow-hidden">
              <CardContent className="flex flex-col items-start gap-4 p-7 sm:p-8">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lift">
                  <Stethoscope className="size-6" />
                </span>
                <div>
                  <h3 className="font-display text-[24px] font-semibold text-ink">How tracking works</h3>
                  <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink/70">
                    Your first photo of a spot becomes its baseline. Each later photo in the same spot name is measured the same way and compared: relative area change, border irregularity and symmetry. Small shifts get a gentle “watch” nudge; larger changes are flagged so you can show a dermatologist both photos.
                  </p>
                </div>
                <div className="grid w-full gap-3 sm:grid-cols-3">
                  {[
                    { level: "baseline" as MoleAlertLevel, text: "First photo — saved as the reference." },
                    { level: "watch" as MoleAlertLevel, text: "Modest change — re-check in 2–4 weeks." },
                    { level: "alert" as MoleAlertLevel, text: "Notable change — see a dermatologist." },
                  ].map((item) => {
                    const meta = ALERT_META[item.level];
                    return (
                      <div key={item.level} className="rounded-2xl border border-white/70 bg-white/75 p-4 backdrop-blur">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold", meta.badge)}>
                          <meta.icon className="size-3" /> {meta.label}
                        </span>
                        <p className="mt-2 text-[12.5px] leading-relaxed text-ink/70">{item.text}</p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ABCDE reminder */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <span className="grid size-7 place-items-center rounded-full bg-apricot-soft text-[#a6502f]">
                  <AlertTriangle className="size-3.5" />
                </span>
                The ABCDE signs dermatologists look for
              </CardTitle>
              <CardDescription>If any of these describe your spot, skip the tracker and book a dermatologist.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
                {ABCDE.map((item) => (
                  <div key={item.letter} className="rounded-2xl border border-border/80 bg-cream/50 px-3.5 py-3">
                    <span className="grid size-7 place-items-center rounded-lg bg-primary font-display text-[14px] font-semibold text-primary-foreground">
                      {item.letter}
                    </span>
                    <p className="mt-2 text-[13px] font-semibold text-ink">{item.name}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{item.body}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* History */}
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                  <Clock className="size-3.5" />
                </span>
                Your tracking history
              </CardTitle>
              <CardDescription>Click any log to view its details and measurements above.</CardDescription>
            </div>
            {logs && logs.length > 0 && (
              <Badge variant="outline" className="bg-cream">
                {logs.length} log{logs.length === 1 ? "" : "s"} · {locationGroups.length} spot{locationGroups.length === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-52 w-full rounded-3xl" />
              ))}
            </div>
          ) : !logs || logs.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-cream/50 px-6 py-12 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-primary shadow-xs">
                <Stethoscope className="size-6" />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-ink">No mole photos yet</h3>
              <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
                Start with any spot you want to keep an eye on. Your first photo becomes its baseline — follow-up photos will show how it&apos;s changing.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {locationGroups.map((group) => (
                <div key={group.location}>
                  <div className="mb-3 flex items-center gap-2">
                    <MapPin className="size-4 text-accent" />
                    <h4 className="text-[14px] font-semibold text-ink">{group.location}</h4>
                    <span className="text-[11.5px] text-muted-foreground">
                      · {group.logs.length} photo{group.logs.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="scroll-slim flex gap-3 overflow-x-auto pb-2">
                    {/* Oldest → newest for a timeline feel */}
                    {[...group.logs].reverse().map((log) => {
                      const meta = ALERT_META[log.comparison.alertLevel] ?? ALERT_META.baseline;
                      const active = selectedLog?._id === log._id;
                      return (
                        <div
                          key={log._id}
                          className={cn(
                            "group relative w-[220px] shrink-0 overflow-hidden rounded-3xl border bg-white transition-all",
                            active ? "border-primary shadow-soft ring-2 ring-primary/15" : "border-border/80 hover:border-primary/35 hover:shadow-soft"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedId(log._id)}
                            className="block w-full cursor-pointer text-left"
                            aria-label={`View log for ${group.location} from ${formatDate(log.createdAt)}`}
                          >
                            <div className="relative h-[132px] overflow-hidden bg-secondary">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={resolveImageUrl(log.imageUrl)}
                                alt={`Mole photo from ${formatDate(log.createdAt)}`}
                                className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                              <div className="absolute left-2.5 top-2.5">
                                <AlertBadge level={log.comparison.alertLevel} />
                              </div>
                            </div>
                            <div className="space-y-1.5 px-4 py-3">
                              <p className="text-[12.5px] font-semibold text-ink">{formatDate(log.createdAt)}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {log.metrics.detected
                                  ? `${log.metrics.areaPercent}% area${log.comparison.previousId ? ` · ${formatSigned(log.comparison.areaChangePct, "%")}` : " · baseline"}`
                                  : "No spot detected"}
                              </p>
                              {log.comparison.alertLevel === "watch" || log.comparison.alertLevel === "alert" ? (
                                <p className="flex items-center gap-1 text-[11px] font-semibold text-[#a1362f]">
                                  <ShieldAlert className="size-3" /> Review with a dermatologist if persistent
                                </p>
                              ) : (
                                <p className="flex items-center gap-1 text-[11px] font-medium text-primary/70">
                                  <CheckCircle2 className="size-3" /> {log.comparison.previousId ? "Compared with previous" : "Reference photo"}
                                </p>
                              )}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(log)}
                            aria-label={`Delete log from ${formatDate(log.createdAt)}`}
                            className="absolute right-2.5 top-2.5 grid size-7 cursor-pointer place-items-center rounded-full bg-white/90 text-muted-foreground opacity-0 shadow-xs backdrop-blur transition-all hover:bg-[#fbe5e2] hover:text-destructive group-hover:opacity-100 focus:opacity-100"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    <div className="flex w-[150px] shrink-0 items-center justify-center rounded-3xl border border-dashed border-border bg-cream/40 px-3 text-center">
                      <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                        <ArrowRight className="mx-auto mb-1.5 size-4 text-muted-foreground/60" />
                        Add the next photo of this spot above
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="flex items-start justify-center gap-1.5 px-4 pb-2 text-center text-[11.5px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
        DermaSense mole tracking compares pixel measurements between your own photos for awareness only. It is not a diagnosis and does not replace a dermatologist&apos;s examination (dermoscopy or biopsy).
      </p>

      {/* Delete confirm */}
      <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v && !deleting) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this mole photo?</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `This removes the ${formatDate(deleteTarget.createdAt)} photo of “${deleteTarget.bodyLocation}” from your history. If it was your first photo, the next photo will become a new baseline.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="bg-white" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? "Deleting…" : "Yes, delete photo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
