"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Copy,
  Droplets,
  Info,
  Leaf,
  Lightbulb,
  Loader2,
  RefreshCw,
  ScanFace,
  Scissors,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Waves,
} from "lucide-react";
import { toast } from "sonner";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError, resolveImageUrl } from "@/lib/api";
import { findShades } from "@/lib/shade-finder";
import type { Scan, TimelineStep, ZoneKey } from "@/lib/types";
import { aiSourceLabel, cn, formatDate, titleCase } from "@/lib/utils";

const ZONE_META: Array<{ key: ZoneKey; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "forehead", label: "Forehead", sub: "T-zone · oil & texture", icon: Sun },
  { key: "nose", label: "Nose", sub: "T-zone · pores & blackheads", icon: Droplets },
  { key: "cheeks", label: "Cheeks", sub: "U-zone · hydration & tone", icon: Waves },
  { key: "chin", label: "Chin", sub: "Hormonal & congestion zone", icon: Sparkles },
];

const RADAR_COLORS = { oiliness: "#e9b44c", dryness: "#5b8fd1", acneScore: "#e07a5f" };

function barColor(value: number, kind: "oil" | "dry" | "acne") {
  if (value >= 65) return kind === "dry" ? "bg-[#5b8fd1]" : "bg-accent";
  if (value >= 42) return "bg-honey";
  return "bg-sage";
}

function zoneStatus(zone: { oiliness: number; dryness: number; acneScore: number }) {
  const top = Math.max(zone.oiliness, zone.dryness, zone.acneScore);
  if (top < 28) return { label: "Balanced", variant: "sage" as const };
  if (zone.acneScore >= 45 && zone.oiliness >= 46) return { label: "Congested & oily", variant: "destructive" as const };
  if (zone.acneScore >= 42) return { label: "Breakout-prone", variant: "accent" as const };
  if (zone.dryness >= 48) return { label: "Dry / tight", variant: "outline" as const };
  if (zone.oiliness >= 50) return { label: "Shiny", variant: "honey" as const };
  if (zone.dryness >= 40) return { label: "Slightly dry", variant: "outline" as const };
  if (zone.acneScore >= 34) return { label: "Mild bumps", variant: "honey" as const };
  return { label: "Mostly calm", variant: "sage" as const };
}

type ProgressState = {
  summary: string;
  milestones: TimelineStep[];
  source: "gemini" | "heuristic";
  loading: boolean;
  error: string | null;
};

export default function ScanReportPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [scan, setScan] = React.useState<Scan | null>(null);
  const [history, setHistory] = React.useState<Scan[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [progress, setProgress] = React.useState<ProgressState>({ summary: "", milestones: [], source: "heuristic", loading: true, error: null });
  const [compare, setCompare] = React.useState(50);
  const [mounted, setMounted] = React.useState(false);
  const [retryTick, setRetryTick] = React.useState(0);

  React.useEffect(() => setMounted(true), []);

  /* Load scan + history */
  React.useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const [scanRes, listRes] = await Promise.all([
          apiFetch<{ scan: Scan }>(`/scans/${id}`),
          apiFetch<{ scans: Scan[] }>("/scans").catch(() => ({ scans: [] as Scan[] })),
        ]);
        if (!alive) return;
        setScan(scanRes.scan);
        setHistory(listRes.scans);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load this scan.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, retryTick]);

  /* Load or generate the 4-week progress timeline */
  React.useEffect(() => {
    if (!scan || !id) return;
    let alive = true;
    if (scan.progressTimeline && scan.progressTimeline.length === 4 && scan.progressSummary) {
      setProgress({
        summary: scan.progressSummary,
        milestones: [...scan.progressTimeline].sort((a, b) => a.week - b.week),
        source: scan.aiSource,
        loading: false,
        error: null,
      });
      return;
    }
    setProgress((p) => ({ ...p, loading: true, error: null }));
    (async () => {
      try {
        const data = await apiFetch<{ summary: string; milestones: TimelineStep[]; source: "gemini" | "heuristic" }>(`/scans/${id}/progress`, {
          method: "POST",
        });
        if (!alive) return;
        setProgress({ summary: data.summary, milestones: data.milestones, source: data.source, loading: false, error: null });
      } catch (err) {
        if (!alive) return;
        setProgress((p) => ({
          ...p,
          loading: false,
          error: err instanceof ApiClientError ? err.message : "Could not build your 4-week outlook right now.",
        }));
      }
    })();
    return () => {
      alive = false;
    };
  }, [scan, id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>
        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <Skeleton className="aspect-[4/5] w-full rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-40 w-full rounded-3xl" />
            <Skeleton className="h-56 w-full rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-white p-8 text-center shadow-soft">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fbe5e2] text-[#a1362f]">
          <Info className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold text-ink">We couldn&apos;t open that report</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{error ?? "This scan may have been removed."}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => setRetryTick((t) => t + 1)} variant="outline">
            <RefreshCw className="size-4" /> Try again
          </Button>
          <Button asChild>
            <Link href="/dashboard/scan">New scan</Link>
          </Button>
        </div>
      </div>
    );
  }

  const prev = history.find((s) => s._id !== scan._id && new Date(s.createdAt).getTime() < new Date(scan.createdAt).getTime());
  const delta = prev ? Math.round(scan.overallScore - prev.overallScore) : null;

  const avgOil = Math.round((scan.zones.forehead.oiliness + scan.zones.nose.oiliness + scan.zones.cheeks.oiliness + scan.zones.chin.oiliness) / 4);
  const avgDry = Math.round((scan.zones.forehead.dryness + scan.zones.nose.dryness + scan.zones.cheeks.dryness + scan.zones.chin.dryness) / 4);
  const maxAcne = Math.max(scan.zones.forehead.acneScore, scan.zones.nose.acneScore, scan.zones.cheeks.acneScore, scan.zones.chin.acneScore);

  const radarData = ZONE_META.map((z) => ({
    zone: z.label,
    Oiliness: scan.zones[z.key].oiliness,
    Dryness: scan.zones[z.key].dryness,
    Acne: scan.zones[z.key].acneScore,
  }));

  const shade = findShades(scan.skinTone);
  const imageUrl = resolveImageUrl(scan.imageUrl);
  const otherScans = history.filter((s) => s._id !== scan._id).slice(0, 6);

  async function copySummary() {
    try {
      const text = [
        `DermaSense AI — skin report (${formatDate(scan!.createdAt)})`,
        `Overall score: ${scan!.overallScore}/100`,
        `Top concerns: ${scan!.topConcerns.join(", ") || "None flagged"}`,
        "",
        scan!.summary,
        "",
        ...ZONE_META.map((z) => {
          const zone = scan!.zones[z.key];
          return `${z.label}: oiliness ${zone.oiliness}, dryness ${zone.dryness}, acne ${zone.acneScore}`;
        }),
        "",
        `Not a medical diagnosis — educational guidance only.`,
      ].join("\n");
      await navigator.clipboard.writeText(text);
      toast.success("Report summary copied to clipboard.");
    } catch {
      toast.error("Couldn't access the clipboard in this browser.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/dashboard/scan"
            className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full border border-border bg-white text-ink transition-colors hover:bg-secondary"
            aria-label="Back to scan"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="pine">
                <Calendar className="size-3" /> {formatDate(scan.createdAt)}
              </Badge>
              <Badge variant="outline" className="bg-white/70">
                <Sparkles className="size-3 text-accent" /> {aiSourceLabel(scan.aiSource)}
              </Badge>
              {scan.topConcerns.slice(0, 1).map((c) => (
                <Badge key={c} variant="accent">
                  {c}
                </Badge>
              ))}
            </div>
            <h2 className="mt-2 font-display text-[28px] font-semibold leading-tight tracking-tight text-ink sm:text-[34px]">
              Your skin report
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="h-10 bg-white px-4" onClick={copySummary}>
            <Copy className="size-4" /> Copy summary
          </Button>
          <Button asChild size="sm" className="h-10 px-5">
            <Link href="/dashboard/scan">
              <ScanFace className="size-4" /> New scan
            </Link>
          </Button>
        </div>
      </div>

      {/* Hero: photo + summary */}
      <div className="grid gap-5 lg:grid-cols-[0.82fr_1.18fr]">
        <Card className="relative overflow-hidden border-primary/10 bg-[#171f1b]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="Your scanned selfie" className="aspect-[4/5] w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a1f19]/85 via-transparent to-[#0a1f19]/20" />
          <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-primary backdrop-blur">
              <ShieldCheck className="mr-1 inline size-3" /> Stored privately
            </span>
          </div>
          <div className="absolute inset-x-4 bottom-4 rounded-3xl border border-white/25 bg-white/92 p-4 shadow-lift backdrop-blur">
            <div className="flex items-center gap-4">
              <div className="relative grid size-[76px] shrink-0 place-items-center">
                <svg viewBox="0 0 100 100" className="size-full -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#efe9df" strokeWidth="9" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke={scan.overallScore >= 70 ? "#0f3f33" : scan.overallScore >= 50 ? "#d99a2b" : "#d2644a"}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray="263.9"
                    strokeDashoffset={263.9 * (1 - scan.overallScore / 100)}
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="font-display text-[24px] font-semibold leading-none text-ink">{scan.overallScore}</span>
                  <span className="block text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Skin score</span>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">Overall skin score</p>
                <p className="mt-1 text-[13px] font-medium leading-snug text-ink/80">
                  {delta !== null ? (
                    <>
                      <TrendingUp className={cn("mr-1 inline size-3.5", delta < 0 && "rotate-180")} />
                      {delta >= 0 ? "Up" : "Down"} {Math.abs(delta)} point{Math.abs(delta) === 1 ? "" : "s"} vs your previous scan
                      {prev ? ` (${formatDate(prev.createdAt)})` : ""}
                    </>
                  ) : (
                    "This is your baseline scan — future scans will show your progress."
                  )}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          {/* Summary */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-display text-[22px] font-semibold">What your skin is telling us</CardTitle>
                <span className="hidden items-center gap-1.5 rounded-full bg-pine-soft px-2.5 py-1 text-[10.5px] font-semibold text-primary sm:inline-flex">
                  <Sparkles className="size-3" /> {aiSourceLabel(scan.aiSource)}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {scan.topConcerns.map((concern) => (
                  <Badge key={concern} variant="accent" className="px-3 py-1.5 text-[12px]">
                    {concern}
                  </Badge>
                ))}
              </div>
              <p className="text-[14.5px] leading-relaxed text-ink/80">{scan.summary}</p>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Avg oiliness", value: avgOil, icon: Droplets, hint: avgOil >= 46 ? "Leaning oily" : "Under control" },
                  { label: "Avg dryness", value: avgDry, icon: Waves, hint: avgDry >= 42 ? "Needs hydration" : "Well hydrated" },
                  { label: "Peak acne score", value: maxAcne, icon: Sparkles, hint: maxAcne >= 42 ? "Active congestion" : "Mostly calm" },
                ].map((m) => (
                  <div key={m.label} className="rounded-2xl border border-border/70 bg-cream px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <m.icon className="size-3.5" /> {m.label}
                    </div>
                    <p className="mt-1.5 font-display text-[26px] font-semibold leading-none text-ink">
                      {m.value}
                      <span className="ml-0.5 text-xs font-medium text-muted-foreground">/100</span>
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{m.hint}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recommendations */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-honey-soft text-[#8a6216]">
                  <Lightbulb className="size-3.5" />
                </span>
                Your action plan
              </CardTitle>
              <CardDescription>Small, specific steps that match your zones and skin type.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {scan.recommendations.map((rec, i) => (
                <div key={i} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-cream/60 px-4 py-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <p className="text-[13.5px] leading-relaxed text-ink/80">{rec}</p>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild size="sm" variant="outline" className="h-10 bg-white">
                  <Link href="/dashboard/routine">
                    Check my routine for clashes <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-10 bg-white">
                  <Link href="/dashboard/products">
                    Shop within my budget <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Zone deep dive + radar */}
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Zone-by-zone breakdown</CardTitle>
                <CardDescription>Lower scores are better. 0–25 calm · 26–44 mild · 45–64 moderate · 65+ high.</CardDescription>
              </div>
              <Badge variant="outline" className="bg-cream">4 zones analysed</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              {ZONE_META.map((meta) => {
                const zone = scan.zones[meta.key];
                const status = zoneStatus(zone);
                return (
                  <div key={meta.key} className="rounded-3xl border border-border/80 bg-cream/50 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-2xl bg-white text-primary shadow-xs">
                          <meta.icon className="size-5" />
                        </span>
                        <div>
                          <h4 className="text-[15px] font-semibold text-ink">{meta.label}</h4>
                          <p className="text-[11.5px] text-muted-foreground">{meta.sub}</p>
                        </div>
                      </div>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </div>

                    <div className="mt-4 space-y-3">
                      {[
                        { label: "Oiliness", value: zone.oiliness, kind: "oil" as const },
                        { label: "Dryness", value: zone.dryness, kind: "dry" as const },
                        { label: "Acne / congestion", value: zone.acneScore, kind: "acne" as const },
                      ].map((row) => (
                        <div key={row.label}>
                          <div className="mb-1 flex items-center justify-between text-[12px]">
                            <span className="font-medium text-ink/65">{row.label}</span>
                            <span className="font-semibold tabular-nums text-ink/85">{row.value}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-white">
                            <div className={cn("h-full rounded-full transition-all", barColor(row.value, row.kind))} style={{ width: `${Math.max(4, row.value)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-[12.5px] leading-relaxed text-ink/70">{zone.notes}</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden bg-white">
          <CardHeader className="pb-0">
            <CardTitle>Skin balance map</CardTitle>
            <CardDescription>How your four zones compare across the three core metrics.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[300px] w-full">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="72%">
                    <PolarGrid stroke="#e8e1d5" />
                    <PolarAngleAxis dataKey="zone" tick={{ fill: "#4b5a51", fontSize: 12, fontWeight: 600 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <RechartsTooltip
                      contentStyle={{ borderRadius: 16, border: "1px solid #e8e1d5", background: "#fffdf9", fontSize: 12 }}
                    />
                    <Radar name="Oiliness" dataKey="Oiliness" stroke={RADAR_COLORS.oiliness} fill={RADAR_COLORS.oiliness} fillOpacity={0.22} strokeWidth={2} />
                    <Radar name="Dryness" dataKey="Dryness" stroke={RADAR_COLORS.dryness} fill={RADAR_COLORS.dryness} fillOpacity={0.16} strokeWidth={2} />
                    <Radar name="Acne" dataKey="Acne" stroke={RADAR_COLORS.acneScore} fill={RADAR_COLORS.acneScore} fillOpacity={0.2} strokeWidth={2} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </RadarChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-[12px] text-muted-foreground">Loading chart…</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hair & beard + Skin tone */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Hair & beard */}
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                <Scissors className="size-3.5" />
              </span>
              Hair &amp; beard insights
            </CardTitle>
            <CardDescription>Reassuring, practical guidance based on the frame you shared.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-border/80 bg-cream/60 px-4 py-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Estimated hair profile</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">{scan.hairBeard.hairType}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/80 bg-white p-4">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-ink/75">Dandruff / flaking risk</span>
                  <span className="font-bold tabular-nums text-ink">{scan.hairBeard.dandruffRisk}</span>
                </div>
                <Progress
                  value={scan.hairBeard.dandruffRisk}
                  className="mt-2.5 h-2"
                  indicatorClassName={scan.hairBeard.dandruffRisk >= 55 ? "bg-accent" : scan.hairBeard.dandruffRisk >= 35 ? "bg-honey" : "bg-sage"}
                />
                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  {scan.hairBeard.dandruffRisk >= 55 ? "Worth an anti-dandruff wash twice a week." : scan.hairBeard.dandruffRisk >= 35 ? "Keep an eye on seasonal flakes." : "Scalp looks fairly settled."}
                </p>
              </div>
              <div className="rounded-2xl border border-border/80 bg-white p-4">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-ink/75">Beard patchiness signal</span>
                  <span className="font-bold tabular-nums text-ink">{scan.hairBeard.beardPatchiness}</span>
                </div>
                <Progress
                  value={scan.hairBeard.beardPatchiness}
                  className="mt-2.5 h-2"
                  indicatorClassName={scan.hairBeard.beardPatchiness >= 55 ? "bg-[#9a7bc0]" : scan.hairBeard.beardPatchiness >= 35 ? "bg-honey" : "bg-sage"}
                />
                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  {scan.hairBeard.beardPatchiness >= 50 ? "Oils condition hair — for persistent patches, see a dermatologist." : "Patchiness is an estimate only when facial hair is visible."}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Care tips</p>
              {scan.hairBeard.tips.map((tip, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-2xl bg-cream/70 px-4 py-3">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                  <p className="text-[13px] leading-relaxed text-ink/80">{tip}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Skin tone & shades */}
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-apricot-soft text-[#a6502f]">
                <Leaf className="size-3.5" />
              </span>
              Skin tone &amp; shade finder
            </CardTitle>
            <CardDescription>Your cheek tone with indicative foundation, tinted sunscreen and concealer families.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-cream/60 p-4">
              <span
                className="size-[68px] shrink-0 rounded-2xl border-4 border-white shadow-soft"
                style={{ background: scan.skinTone.hex }}
                aria-label={`Skin tone ${scan.skinTone.hex}`}
              />
              <div className="min-w-0">
                <p className="font-display text-[22px] font-semibold leading-tight text-ink">
                  {scan.skinTone.shadeCategory} · {shade.undertoneLabel}
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-muted-foreground">{scan.skinTone.hex.toUpperCase()}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant="sage" className="capitalize">{scan.skinTone.undertone} undertone</Badge>
                  <Badge variant="honey">{shade.depth} depth</Badge>
                </div>
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-ink/70">{shade.summary}</p>

            <div className="space-y-3">
              {shade.picks.map((pick) => (
                <div key={pick.type} className="rounded-2xl border border-border/80 bg-white p-4">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-accent">{pick.type}</p>
                  <p className="mt-1 text-[14px] font-semibold text-ink">{pick.shade}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{pick.examples}</p>
                  <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-ink/65">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-honey" /> {pick.tip}
                  </p>
                </div>
              ))}
            </div>

            <ul className="space-y-1.5 rounded-2xl bg-cream/70 px-4 py-3.5">
              {shade.tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-ink/70">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" /> {tip}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* 4-week outlook */}
      <Card className="overflow-hidden border-primary/15 bg-white">
        <CardHeader className="bg-hero-glow pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                <Clock className="size-3.5" /> 4-week progress predictor
              </p>
              <CardTitle className="mt-1.5 font-display text-[26px] font-semibold">What the next four weeks can look like</CardTitle>
              <CardDescription className="mt-1 max-w-2xl">
                Realistic expectations for a consistent routine — not a promise. Everyone&apos;s skin moves at its own pace.
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-white/70">
              <Sparkles className="size-3 text-accent" /> {progress.loading ? "Building your outlook…" : aiSourceLabel(progress.source)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          {progress.loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-44 w-full rounded-3xl" />
              ))}
            </div>
          ) : progress.error ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-8 text-center">
              <p className="text-[13.5px] font-medium text-[#a1362f]">{progress.error}</p>
              <Button
                size="sm"
                variant="outline"
                className="bg-white"
                onClick={() => {
                  setScan((s) => (s ? { ...s, progressTimeline: [], progressSummary: "" } : s));
                  setRetryTick((t) => t + 1);
                }}
              >
                <RefreshCw className="size-3.5" /> Try generating again
              </Button>
            </div>
          ) : (
            <>
              {progress.summary && (
                <p className="rounded-2xl border border-border/70 bg-cream/70 px-5 py-4 text-[14px] leading-relaxed text-ink/80">{progress.summary}</p>
              )}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {progress.milestones.map((step, idx) => (
                  <div key={step.week} className="relative flex flex-col rounded-3xl border border-border/80 bg-cream/50 p-5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">
                        Week {step.week}
                      </span>
                      {idx < progress.milestones.length - 1 && (
                        <ArrowRight className="hidden size-4 text-muted-foreground/50 xl:block" />
                      )}
                    </div>
                    <h4 className="mt-3 text-[15.5px] font-semibold leading-snug text-ink">{step.title}</h4>
                    <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ink/70">{step.expectation}</p>
                    <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-[12px] leading-relaxed text-primary">
                      <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-honey" /> {step.tip}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Before / after simulation */}
          <div className="grid gap-5 rounded-3xl border border-border/80 bg-cream/50 p-5 lg:grid-cols-[minmax(0,440px)_1fr] lg:items-center">
            <div>
              <div className="relative mx-auto aspect-[4/5] w-full max-w-[360px] overflow-hidden rounded-3xl border-4 border-white bg-secondary shadow-lift">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt="Current skin" className="absolute inset-0 size-full object-cover" />
                {/* Simulated calmer-skin layer revealed on the right */}
                <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${compare}%)` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Simulated calmer skin preview"
                    className="size-full object-cover"
                    style={{ filter: "saturate(0.82) brightness(1.05) contrast(0.93) blur(0.4px)" }}
                  />
                  <div className="absolute inset-0 bg-[#fff1e6] opacity-15" />
                </div>
                <div className="absolute inset-y-0 w-[2px] bg-white shadow-[0_0_0_1px_rgba(15,63,51,0.2)]" style={{ left: `${compare}%` }} />
                <span className="absolute left-3 top-3 rounded-full bg-[#0a2c24]/80 px-3 py-1 text-[10.5px] font-semibold text-white backdrop-blur">
                  Now
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-white/92 px-3 py-1 text-[10.5px] font-semibold text-primary backdrop-blur">
                  Week 4 · simulated
                </span>
              </div>
              <div className="mx-auto mt-4 max-w-[360px]">
                <label htmlFor="compare-range" className="mb-2 flex items-center justify-between text-[11.5px] font-semibold text-ink/65">
                  <span>Slide to compare</span>
                  <span className="tabular-nums text-muted-foreground">{compare}% now · {100 - compare}% preview</span>
                </label>
                <input
                  id="compare-range"
                  type="range"
                  min={0}
                  max={100}
                  value={compare}
                  onChange={(e) => setCompare(Number(e.target.value))}
                  className="range-brand"
                  style={{ ["--range-progress" as string]: `${compare}%` }}
                />
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="font-display text-[22px] font-semibold text-ink">A visual reminder of why consistency matters</h4>
              <p className="text-[13.5px] leading-relaxed text-ink/70">
                The right side applies a mild calming filter to your own photo to illustrate how reduced redness and shine might look after a month of consistent care. It is a motivational simulation — <strong className="font-semibold text-ink">not a prediction</strong> of your results.
              </p>
              <ul className="space-y-2 text-[13px] text-ink/75">
                {[
                  "Take a new scan every 2–3 weeks in the same light to track your real progress.",
                  "Log sleep, water and breakouts daily so your diary can spot triggers.",
                  "Introduce only one new active at a time — your routine checker can help.",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-pine-soft text-primary">
                      <Check className="size-2.5" />
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button asChild size="sm" className="h-10">
                  <Link href="/dashboard/scan">
                    <ScanFace className="size-4" /> Take a re-scan later
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-10 bg-white">
                  <Link href="/dashboard/diary">
                    Open acne diary <ArrowUpRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* History */}
      {otherScans.length > 0 && (
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Your other scans</CardTitle>
                <CardDescription>Open any past report or compare how your score is moving.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="scroll-slim flex gap-3 overflow-x-auto pb-1">
              {otherScans.map((item) => (
                <Link
                  key={item._id}
                  href={`/dashboard/scan/${item._id}`}
                  className="group w-[168px] shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-cream transition-all hover:border-primary/30 hover:shadow-soft"
                >
                  <div className="relative h-[110px] overflow-hidden bg-secondary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveImageUrl(item.imageUrl)}
                      alt={`Scan from ${formatDate(item.createdAt)}`}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute right-2 top-2 rounded-full bg-white/92 px-2 py-0.5 text-[11px] font-bold text-primary">
                      {item.overallScore}
                    </span>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="text-[12.5px] font-semibold text-ink">{formatDate(item.createdAt)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{titleCase(item.topConcerns[0] ?? "Balanced")}</p>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start justify-center gap-1.5 px-4 pb-2 text-center text-[11.5px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
        DermaSense AI provides educational skincare guidance and cosmetic shade suggestions — it is not a medical diagnosis. Consult a dermatologist for persistent, painful or rapidly changing skin concerns.
      </p>
    </div>
  );
}
