"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronRight,
  IndianRupee,
  MapPin,
  MessagesSquare,
  NotebookPen,
  Plus,
  ScanFace,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { ScoreRing } from "@/components/score-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError, resolveImageUrl } from "@/lib/api";
import type { DailyLog, QuestionListItem, QuestionsListResponse, Scan, SkinType } from "@/lib/types";
import { aiSourceLabel, formatDate, localDayKey, timeAgo, titleCase } from "@/lib/utils";

const SKIN_TYPES: SkinType[] = ["oily", "dry", "combination", "normal", "sensitive"];
const CITIES = ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Mumbai", "Pune", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Jaipur", "Indore", "Lucknow", "Chandigarh", "Other"];

const QUICK_TOOLS = [
  {
    href: "/dashboard/routine",
    title: "Routine checker",
    desc: "Spot retinol × acid clashes before they irritate.",
    icon: ShieldAlert,
    tint: "bg-[#fbe5e2] text-[#a1362f]",
  },
  {
    href: "/dashboard/products",
    title: "Product finder",
    desc: "Indian picks under ₹300, ₹500 or ₹1000.",
    icon: IndianRupee,
    tint: "bg-honey-soft text-[#8a6216]",
  },
  {
    href: "/dashboard/diary",
    title: "Acne diary",
    desc: "Log sleep, water, stress & breakouts daily.",
    icon: NotebookPen,
    tint: "bg-pine-soft text-primary",
  },
  {
    href: "/dashboard/moles",
    title: "Mole tracker",
    desc: "Compare a spot over time with clear alerts.",
    icon: Stethoscope,
    tint: "bg-[#efe8f8] text-[#5d3c85]",
  },
];

function MetricBar({ label, value, tone }: { label: string; value: number; tone: "oil" | "dry" | "acne" }) {
  const color =
    value >= 65
      ? tone === "dry"
        ? "bg-[#5b8fd1]"
        : "bg-accent"
      : value >= 42
        ? "bg-honey"
        : "bg-sage";
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
        <span className="font-medium text-ink/65">{label}</span>
        <span className="font-semibold tabular-nums text-ink/80">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(4, value)}%` }} />
      </div>
    </div>
  );
}

export default function DashboardOverviewPage() {
  const { user, updateProfile } = useAuth();
  const [scans, setScans] = React.useState<Scan[] | null>(null);
  const [logs, setLogs] = React.useState<DailyLog[] | null>(null);
  const [questions, setQuestions] = React.useState<QuestionListItem[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Profile editor state
  const [skinType, setSkinType] = React.useState<string>(user?.skinType ?? "");
  const [city, setCity] = React.useState<string>(user?.city || "");
  const [savingProfile, setSavingProfile] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      setSkinType(user.skinType ?? "");
      setCity(user.city || "");
    }
  }, [user]);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [scansRes, logsRes, questionsRes] = await Promise.all([
          apiFetch<{ scans: Scan[] }>("/scans"),
          apiFetch<{ logs: DailyLog[] }>("/logs?days=30"),
          apiFetch<QuestionsListResponse>("/questions?limit=3"),
        ]);
        if (!alive) return;
        setScans(scansRes.scans);
        setLogs(logsRes.logs);
        setQuestions(questionsRes.questions);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load your dashboard data.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loading = !error && (scans === null || logs === null || questions === null);
  const latest = scans?.[0] ?? null;
  const previous = scans?.[1] ?? null;
  const scoreDelta = latest && previous ? Math.round(latest.overallScore - previous.overallScore) : null;
  const todayKey = localDayKey();
  const loggedToday = !!logs?.some((l) => l.date.slice(0, 10) === todayKey);
  const recentLogs = (logs ?? []).slice(-14);
  const avgBreakout = recentLogs.length
    ? Math.round((recentLogs.reduce((s, l) => s + l.breakoutSeverity, 0) / recentLogs.length) * 10) / 10
    : null;

  async function saveProfile() {
    setSavingProfile(true);
    try {
      await updateProfile({
        skinType: (skinType || null) as SkinType | null,
        city: city === "Other" ? "Other" : city,
      });
      toast.success("Skin profile updated — recommendations will use this.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not update your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  const profileDirty = (user?.skinType ?? "") !== skinType || (user?.city || "") !== city;
  const firstName = user?.name.split(" ")[0] ?? "there";

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Your skin workspace</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Welcome back, {firstName}.
          </h2>
          <p className="mt-1.5 text-[14.5px] text-muted-foreground">
            Here&apos;s how your skin is doing — and the next small step that will help most.
          </p>
        </div>
        <Button asChild className="h-11 self-start sm:self-auto">
          <Link href="/dashboard/scan">
            <ScanFace className="size-4" /> {latest ? "Take a new scan" : "Take your first scan"}
          </Link>
        </Button>
      </div>

      {error && (
        <div className="rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-4 text-sm font-medium text-[#a1362f]">{error}</div>
      )}

      {/* Hero row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.55fr_1fr]">
        {/* Latest scan / first scan */}
        <Card className="overflow-hidden border-primary/10 bg-white">
          {loading && !latest ? (
            <div className="space-y-4 p-6">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ) : latest ? (
            <div className="bg-hero-glow">
              <div className="grid gap-0 md:grid-cols-[210px_1fr]">
                <div className="relative min-h-[190px] overflow-hidden bg-secondary/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveImageUrl(latest.imageUrl)}
                    alt="Your latest skin scan"
                    className="absolute inset-0 size-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/45 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10.5px] font-semibold text-primary backdrop-blur">
                    <Calendar className="size-3" /> {formatDate(latest.createdAt)}
                  </div>
                </div>
                <div className="flex flex-col justify-between gap-5 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="pine">Latest scan</Badge>
                        <Badge variant="outline" className="bg-white/70">
                          <Sparkles className="size-3 text-accent" /> {aiSourceLabel(latest.aiSource)}
                        </Badge>
                      </div>
                      <h3 className="mt-3 font-display text-[22px] font-semibold leading-snug text-ink">
                        {latest.topConcerns.slice(0, 2).join(" · ") || "Balanced skin"}
                      </h3>
                      <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-ink/70 line-clamp-3">{latest.summary}</p>
                    </div>
                    <div className="flex flex-col items-center">
                      <ScoreRing value={latest.overallScore} size={92} stroke={9} />
                      {scoreDelta !== null && (
                        <span
                          className={`mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold ${
                            scoreDelta >= 0 ? "text-primary" : "text-[#b5563f]"
                          }`}
                        >
                          <TrendingUp className={`size-3.5 ${scoreDelta < 0 ? "rotate-180" : ""}`} />
                          {scoreDelta >= 0 ? "+" : ""}
                          {scoreDelta} vs last
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" className="h-10 px-5">
                      <Link href={`/dashboard/scan/${latest._id}`}>
                        View full report <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="h-10 bg-white/70 px-4">
                      <Link href="/dashboard/routine">Check my routine</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-hero-glow flex flex-col items-start gap-4 p-7 sm:p-9">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lift">
                <ScanFace className="size-6" />
              </span>
              <div>
                <h3 className="font-display text-[24px] font-semibold text-ink">Start with one honest selfie</h3>
                <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-ink/70">
                  In about 40 seconds you&apos;ll get a zone-by-zone read of oiliness, dryness and congestion, plus hair &amp; beard insights, your skin tone and shade family — and a 4-week plan.
                </p>
              </div>
              <Button asChild size="lg" className="h-12 px-7">
                <Link href="/dashboard/scan">
                  <ScanFace className="size-4" /> Take my first scan
                </Link>
              </Button>
            </div>
          )}
        </Card>

        {/* Skin profile */}
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                  <Sparkles className="size-3.5" />
                </span>
                Your skin profile
              </CardTitle>
              <Badge variant={user?.skinType ? "sage" : "honey"}>{user?.skinType ? titleCase(user.skinType) : "Incomplete"}</Badge>
            </div>
            <CardDescription>Used to personalise product picks, scan notes and the Gujarati assistant.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Skin type</Label>
              <div className="flex flex-wrap gap-1.5">
                {SKIN_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSkinType(t)}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold capitalize transition-all ${
                      skinType === t
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-white text-ink/70 hover:border-primary/40"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ov-city">City</Label>
                <Select value={city || undefined} onValueChange={setCity}>
                  <SelectTrigger id="ov-city" className="h-10 rounded-xl text-[13px]">
                    <span className="flex items-center gap-1.5 truncate">
                      <MapPin className="size-3.5 text-muted-foreground" />
                      <SelectValue placeholder="Select" />
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {CITIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Age</Label>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-input bg-cream px-3.5 text-[13px] text-ink/75">
                  <Calendar className="size-3.5 text-muted-foreground" />
                  {user?.age ? `${user.age} years` : "Not shared"}
                </div>
              </div>
            </div>
            <Button onClick={saveProfile} disabled={!profileDirty || savingProfile} size="sm" className="h-10 w-full">
              {savingProfile ? "Saving…" : profileDirty ? "Save skin profile" : "Profile up to date"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Stat strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Latest skin score",
            value: latest ? `${latest.overallScore}` : "—",
            suffix: latest ? "/ 100" : "",
            hint: scoreDelta !== null ? `${scoreDelta >= 0 ? "+" : ""}${scoreDelta} since previous scan` : "From your latest scan",
            icon: TrendingUp,
            tint: "bg-pine-soft text-primary",
          },
          {
            label: "Scans taken",
            value: scans ? `${scans.length}` : "…",
            suffix: "",
            hint: latest ? `Last scan ${timeAgo(latest.createdAt)}` : "No scans yet",
            icon: ScanFace,
            tint: "bg-apricot-soft text-[#a6502f]",
          },
          {
            label: "Diary entries (30d)",
            value: logs ? `${logs.length}` : "…",
            suffix: "",
            hint: loggedToday ? "Today is already logged ✓" : "Today isn't logged yet",
            icon: NotebookPen,
            tint: "bg-honey-soft text-[#8a6216]",
          },
          {
            label: "Avg breakout (2 wks)",
            value: avgBreakout !== null ? `${avgBreakout}` : "—",
            suffix: avgBreakout !== null ? "/ 5" : "",
            hint: avgBreakout !== null ? (avgBreakout <= 2 ? "Mostly calm days" : avgBreakout <= 3 ? "Mild, manageable flares" : "Flare-up period") : "Log a few days to see",
            icon: Sparkles,
            tint: "bg-sage-soft text-[#2f6252]",
          },
        ].map((stat) => (
          <Card key={stat.label} className="card-hover bg-white p-5">
            <div className="flex items-start justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
              <span className={`grid size-9 place-items-center rounded-xl ${stat.tint}`}>
                <stat.icon className="size-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-[34px] font-semibold leading-none text-ink">
              {stat.value}
              {stat.suffix && <span className="ml-1 text-base font-medium text-muted-foreground">{stat.suffix}</span>}
            </p>
            <p className="mt-2 text-[12px] text-muted-foreground">{stat.hint}</p>
          </Card>
        ))}
      </div>

      {/* Quick tools + diary snapshot */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.45fr_1fr]">
        <section className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h3 className="font-display text-xl font-semibold text-ink">Quick tools</h3>
            <span className="text-[12px] text-muted-foreground">Everything you need today</span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {QUICK_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="card-hover group flex items-start gap-4 rounded-3xl border border-border/80 bg-white p-5"
              >
                <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tool.tint}`}>
                  <tool.icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[15px] font-semibold text-ink">{tool.title}</h4>
                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{tool.desc}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* Recent scans */}
          <div className="mt-5 rounded-3xl border border-border/80 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-ink">Scan history</h3>
              <Link href="/dashboard/scan" className="text-[12.5px] font-semibold text-primary hover:underline">
                View all
              </Link>
            </div>
            {loading ? (
              <div className="flex gap-3">
                <Skeleton className="h-20 w-40" />
                <Skeleton className="h-20 w-40" />
              </div>
            ) : scans && scans.length > 0 ? (
              <div className="scroll-slim flex gap-3 overflow-x-auto pb-1">
                {scans.slice(0, 5).map((scan) => (
                  <Link
                    key={scan._id}
                    href={`/dashboard/scan/${scan._id}`}
                    className="group w-[172px] shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-cream transition-all hover:border-primary/30 hover:shadow-soft"
                  >
                    <div className="relative h-[88px] overflow-hidden bg-secondary">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveImageUrl(scan.imageUrl)}
                        alt=""
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-primary">
                        {scan.overallScore}
                      </span>
                    </div>
                    <div className="px-3 py-2.5">
                      <p className="text-[12px] font-semibold text-ink">{formatDate(scan.createdAt)}</p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{scan.topConcerns[0] ?? "Balanced"}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-cream px-4 py-5 text-center text-[13px] text-muted-foreground">
                No scans yet — your first report will appear here.
              </p>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-5">
          {/* Diary snapshot */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <NotebookPen className="size-4 text-primary" /> Acne diary snapshot
                </CardTitle>
                <Badge variant={loggedToday ? "sage" : "honey"}>{loggedToday ? "Logged today" : "Not logged today"}</Badge>
              </div>
              <CardDescription>Last 14 logged days · breakout severity out of 5</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-24 w-full" />
              ) : recentLogs.length > 0 ? (
                <>
                  <div className="flex h-24 items-end gap-1.5">
                    {recentLogs.map((log) => (
                      <div key={log._id} className="group relative flex flex-1 flex-col items-center gap-1">
                        <div className="flex h-[72px] w-full items-end justify-center">
                          <div
                            className={`w-full max-w-[22px] rounded-t-lg transition-colors ${
                              log.breakoutSeverity >= 4 ? "bg-accent" : log.breakoutSeverity === 3 ? "bg-honey" : "bg-sage"
                            }`}
                            style={{ height: `${Math.max(12, (log.breakoutSeverity / 5) * 100)}%` }}
                            title={`${formatDate(log.date)} — breakout ${log.breakoutSeverity}/5, sleep ${log.sleepHours}h`}
                          />
                        </div>
                        <span className="text-[9px] font-medium text-muted-foreground">{new Date(log.date).getUTCDate()}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-2xl bg-cream px-3 py-2.5">
                      <p className="text-[11px] text-muted-foreground">Avg sleep</p>
                      <p className="font-display text-lg font-semibold text-ink">
                        {(recentLogs.reduce((s, l) => s + l.sleepHours, 0) / recentLogs.length).toFixed(1)}h
                      </p>
                    </div>
                    <div className="rounded-2xl bg-cream px-3 py-2.5">
                      <p className="text-[11px] text-muted-foreground">Avg water</p>
                      <p className="font-display text-lg font-semibold text-ink">
                        {(recentLogs.reduce((s, l) => s + l.waterLiters, 0) / recentLogs.length).toFixed(1)}L
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm" className="mt-4 h-10 w-full bg-white">
                    <Link href="/dashboard/diary">
                      {loggedToday ? "Open diary & insights" : "Log today in 20 seconds"} <ChevronRight className="size-4" />
                    </Link>
                  </Button>
                </>
              ) : (
                <div className="rounded-2xl bg-cream p-4 text-center">
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    Track sleep, water, stress, junk food and breakouts to discover your hidden triggers.
                  </p>
                  <Button asChild size="sm" className="mt-3 h-10">
                    <Link href="/dashboard/diary">
                      <Plus className="size-4" /> Add today&apos;s log
                    </Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Community preview */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <MessagesSquare className="size-4 text-primary" /> Latest from the community
                </CardTitle>
                <Link href="/dashboard/community" className="text-[12.5px] font-semibold text-primary hover:underline">
                  See all
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {loading
                ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)
                : (questions ?? []).map((q) => (
                    <Link
                      key={q.id}
                      href={`/dashboard/community/${q.id}`}
                      className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-cream/60 px-4 py-3 transition-colors hover:border-primary/25 hover:bg-pine-soft/50"
                    >
                      <span className="mt-1.5 grid size-6 shrink-0 place-items-center rounded-full bg-white text-[10px] font-bold text-primary">
                        {q.alias.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold leading-snug text-ink line-clamp-2">{q.title}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {q.repliesCount} {q.repliesCount === 1 ? "reply" : "replies"} · {timeAgo(q.createdAt)}
                        </p>
                      </div>
                      <Check className="mt-1 size-3.5 shrink-0 text-sage opacity-0 transition-opacity group-hover:opacity-100" />
                    </Link>
                  ))}
              {!loading && (questions ?? []).length === 0 && (
                <p className="text-[13px] text-muted-foreground">No questions yet — be the first to ask.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Zone bars of the latest scan */}
      {latest && (
        <Card className="bg-white">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Zone breakdown · latest scan</CardTitle>
                <CardDescription>Lower scores are better. 0–25 calm · 26–44 mild · 45–64 moderate · 65+ high.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-9">
                <Link href={`/dashboard/scan/${latest._id}`}>
                  Full report <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
              {(["forehead", "nose", "cheeks", "chin"] as const).map((zone) => (
                <div key={zone} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[13px] font-bold capitalize text-ink">{zone}</h4>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {zone === "cheeks" ? "U-zone" : "T-zone"}
                    </Badge>
                  </div>
                  <MetricBar label="Oiliness" value={latest.zones[zone].oiliness} tone="oil" />
                  <MetricBar label="Dryness" value={latest.zones[zone].dryness} tone="dry" />
                  <MetricBar label="Acne score" value={latest.zones[zone].acneScore} tone="acne" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-[11.5px] text-muted-foreground">
        <Sparkles className="size-3.5 text-accent" /> DermaSense gives educational guidance, not a medical diagnosis. See a dermatologist for persistent or painful concerns.
      </p>
    </div>
  );
}
