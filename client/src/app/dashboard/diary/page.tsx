"use client";

import * as React from "react";
import {
  Apple,
  Brain,
  Calendar,
  Check,
  Droplets,
  HeartPulse,
  Info,
  Lightbulb,
  Loader2,
  Moon,
  NotebookPen,
  PartyPopper,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { apiFetch, ApiClientError } from "@/lib/api";
import type { DailyLog, InsightCorrelation, InsightsResponse } from "@/lib/types";
import { aiSourceLabel, cn, formatDate, localDayKey } from "@/lib/utils";

type FormState = {
  date: string;
  waterLiters: number;
  sleepHours: number;
  junkFoodLevel: number;
  stressLevel: number;
  breakoutSeverity: number;
  periodDay: boolean;
  newProductUsed: string;
};

const DEFAULT_FORM = (): FormState => ({
  date: localDayKey(),
  waterLiters: 2.5,
  sleepHours: 7.5,
  junkFoodLevel: 2,
  stressLevel: 2,
  breakoutSeverity: 2,
  periodDay: false,
  newProductUsed: "",
});

const LEVELS: Array<{ value: number; label: string; hint: string }> = [
  { value: 1, label: "1", hint: "Lowest" },
  { value: 2, label: "2", hint: "" },
  { value: 3, label: "3", hint: "" },
  { value: 4, label: "4", hint: "" },
  { value: 5, label: "5", hint: "Highest" },
];

const BREAKOUT_LABELS: Record<number, string> = {
  1: "Clear skin",
  2: "Tiny bumps",
  3: "Mild breakout",
  4: "Noticeable flare",
  5: "Major flare",
};

const JUNK_LABELS: Record<number, string> = {
  1: "Clean eating",
  2: "A little",
  3: "Moderate",
  4: "Quite a bit",
  5: "Heavy junk day",
};

const STRESS_LABELS: Record<number, string> = {
  1: "Very calm",
  2: "Relaxed",
  3: "Busy but okay",
  4: "Stressed",
  5: "Overwhelmed",
};

function LevelPicker({
  value,
  onChange,
  labels,
  activeClass,
}: {
  value: number;
  onChange: (v: number) => void;
  labels: Record<number, string>;
  activeClass: string;
}) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-1.5">
        {LEVELS.map((lvl) => (
          <button
            key={lvl.value}
            type="button"
            onClick={() => onChange(lvl.value)}
            aria-pressed={value === lvl.value}
            className={cn(
              "h-9 cursor-pointer rounded-xl border text-[13px] font-bold transition-all",
              value === lvl.value ? activeClass : "border-border bg-white text-muted-foreground hover:border-primary/30 hover:text-ink"
            )}
          >
            {lvl.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11.5px] text-muted-foreground">
        {value}/5 · {labels[value]}
      </p>
    </div>
  );
}

function correlationStyle(c: InsightCorrelation) {
  const risk = c.direction === "risk";
  return {
    badge: risk ? "bg-[#fbe5e2] text-[#a1362f]" : "bg-pine-soft text-primary",
    icon: risk ? TrendingUp : TrendingDown,
    iconWrap: risk ? "bg-[#fbe5e2] text-[#a1362f]" : "bg-pine-soft text-primary",
    label: risk ? "Risk factor" : "Protective factor",
  };
}

const CHART_STYLE = { borderRadius: 14, border: "1px solid #e8e1d5", background: "#fffdf9", fontSize: 12 };

export default function DiaryPage() {
  const [form, setForm] = React.useState<FormState>(() => DEFAULT_FORM());
  const [logs, setLogs] = React.useState<DailyLog[] | null>(null);
  const [insights, setInsights] = React.useState<InsightsResponse | null>(null);
  const [insightsLoading, setInsightsLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [insightsError, setInsightsError] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [formError, setFormError] = React.useState<string | null>(null);
  const todayKey = React.useMemo(() => localDayKey(), []);

  React.useEffect(() => setMounted(true), []);

  /* Load logs, then insights. */
  React.useEffect(() => {
    let alive = true;
    setInsightsLoading(true);
    setInsightsError(null);
    apiFetch<{ logs: DailyLog[] }>("/logs?days=30")
      .then((res) => {
        if (!alive) return;
        setLogs(res.logs);
        const existing = res.logs.find((l) => l.date.slice(0, 10) === form.date);
        if (existing) {
          setForm((f) => ({
            ...f,
            waterLiters: existing.waterLiters,
            sleepHours: existing.sleepHours,
            junkFoodLevel: existing.junkFoodLevel,
            stressLevel: existing.stressLevel,
            breakoutSeverity: existing.breakoutSeverity,
            periodDay: existing.periodDay,
            newProductUsed: existing.newProductUsed,
          }));
        }
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load your diary.");
      });

    apiFetch<InsightsResponse>("/logs/insights?days=30")
      .then((res) => {
        if (!alive) return;
        setInsights(res);
        setInsightsLoading(false);
      })
      .catch((err) => {
        if (!alive) return;
        setInsightsError(err instanceof ApiClientError ? err.message : "Could not load insights.");
        setInsightsLoading(false);
      });

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  /* When the chosen date changes, prefill from an existing log if present. */
  React.useEffect(() => {
    if (!logs) return;
    const existing = logs.find((l) => l.date.slice(0, 10) === form.date);
    if (existing) {
      setForm((f) => ({
        ...f,
        waterLiters: existing.waterLiters,
        sleepHours: existing.sleepHours,
        junkFoodLevel: existing.junkFoodLevel,
        stressLevel: existing.stressLevel,
        breakoutSeverity: existing.breakoutSeverity,
        periodDay: existing.periodDay,
        newProductUsed: existing.newProductUsed,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.date]);

  const existingForDate = !!logs?.some((l) => l.date.slice(0, 10) === form.date);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setFormError(null);
  }

  async function saveLog(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.date) {
      setFormError("Please choose a date.");
      return;
    }
    if (form.date > todayKey) {
      setFormError("You can't log a future date.");
      return;
    }
    if (form.waterLiters < 0 || form.waterLiters > 10) {
      setFormError("Water intake should be between 0 and 10 litres.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ log: DailyLog; updated: boolean }>("/logs", {
        method: "POST",
        body: {
          date: form.date,
          waterLiters: form.waterLiters,
          sleepHours: form.sleepHours,
          junkFoodLevel: form.junkFoodLevel,
          stressLevel: form.stressLevel,
          breakoutSeverity: form.breakoutSeverity,
          periodDay: form.periodDay,
          newProductUsed: form.newProductUsed.trim(),
        },
      });
      toast.success(res.updated ? "Today's entry was updated." : "Daily log saved — keep it up!");
      setRefreshTick((t) => t + 1);
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : "Could not save your log. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteLog(id: string) {
    try {
      await apiFetch(`/logs/${id}`, { method: "DELETE" });
      toast.success("Log entry deleted.");
      setLogs((prev) => (prev ? prev.filter((l) => l._id !== id) : prev));
      setRefreshTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not delete that entry.");
    }
  }

  const chartData = (logs ?? []).map((l) => ({
    day: new Date(l.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }),
    Sleep: l.sleepHours,
    Water: l.waterLiters,
    Breakout: l.breakoutSeverity,
  }));

  const stats = insights?.stats;
  const recentLogs = [...(logs ?? [])].reverse().slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Acne &amp; lifestyle diary</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Find the pattern behind your flare-ups.
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Twenty seconds a day. Log sleep, water, stress, junk food, periods and breakouts — DermaSense connects the dots across your last 30 days and tells you what your skin seems to react to.
          </p>
        </div>
        <Badge variant="outline" className="self-start bg-white/70 lg:self-auto">
          <HeartPulse className="size-3 text-accent" /> {logs?.length ?? 0} of the last 30 days logged
        </Badge>
      </div>

      {error && (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-6 text-center">
          <p className="text-[13.5px] font-medium text-[#a1362f]">{error}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={() => setRefreshTick((t) => t + 1)}>
            <RefreshCw className="size-3.5" /> Try again
          </Button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[430px_1fr]">
        {/* Log form */}
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                  <NotebookPen className="size-3.5" />
                </span>
                {existingForDate ? "Edit this day's log" : "Today's quick log"}
              </CardTitle>
              {existingForDate && <Badge variant="sage"><Check className="size-3" /> Already logged</Badge>}
            </div>
            <CardDescription>Small honest numbers beat perfect guesses. You can edit any day later.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveLog} className="space-y-5">
              {/* Date */}
              <div className="space-y-1.5">
                <Label htmlFor="log-date">Date</Label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="log-date"
                    type="date"
                    max={todayKey}
                    value={form.date}
                    onChange={(e) => update("date", e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Sleep */}
              <div className="rounded-2xl border border-border/80 bg-cream/50 p-4">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5">
                    <Moon className="size-3.5 text-[#5b6fb0]" /> Sleep last night
                  </Label>
                  <span className="rounded-full bg-white px-3 py-1 text-[12.5px] font-bold tabular-nums text-primary shadow-xs">
                    {form.sleepHours.toFixed(1)} h
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={0.5}
                  value={form.sleepHours}
                  onChange={(e) => update("sleepHours", Number(e.target.value))}
                  className="range-brand mt-4"
                  style={{ ["--range-progress" as string]: `${(form.sleepHours / 12) * 100}%` }}
                  aria-label="Sleep hours"
                />
                <div className="mt-1.5 flex justify-between text-[10.5px] text-muted-foreground">
                  <span>0h</span>
                  <span className="font-semibold text-primary">7–9h is the sweet spot</span>
                  <span>12h</span>
                </div>
              </div>

              {/* Water */}
              <div className="rounded-2xl border border-border/80 bg-cream/50 p-4">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5">
                    <Droplets className="size-3.5 text-[#3f8fb8]" /> Water intake
                  </Label>
                  <span className="rounded-full bg-white px-3 py-1 text-[12.5px] font-bold tabular-nums text-primary shadow-xs">
                    {form.waterLiters.toFixed(1)} L
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={0.1}
                  value={form.waterLiters}
                  onChange={(e) => update("waterLiters", Number(e.target.value))}
                  className="range-brand mt-4"
                  style={{ ["--range-progress" as string]: `${(form.waterLiters / 6) * 100}%`, accentColor: "#3f8fb8" }}
                  aria-label="Water intake in litres"
                />
                <div className="mt-1.5 flex justify-between text-[10.5px] text-muted-foreground">
                  <span>0 L</span>
                  <span className="font-semibold text-primary">2–3 L is a good target</span>
                  <span>6 L</span>
                </div>
              </div>

              {/* Breakout */}
              <div>
                <Label className="mb-2 flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-accent" /> Breakout severity
                </Label>
                <LevelPicker
                  value={form.breakoutSeverity}
                  onChange={(v) => update("breakoutSeverity", v)}
                  labels={BREAKOUT_LABELS}
                  activeClass="border-accent bg-accent text-white shadow-sm"
                />
              </div>

              {/* Junk + stress side by side */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className="mb-2 flex items-center gap-1.5">
                    <Apple className="size-3.5 text-[#c07a2b]" /> Junk / sugary food
                  </Label>
                  <LevelPicker
                    value={form.junkFoodLevel}
                    onChange={(v) => update("junkFoodLevel", v)}
                    labels={JUNK_LABELS}
                    activeClass="border-honey bg-honey text-white shadow-sm"
                  />
                </div>
                <div>
                  <Label className="mb-2 flex items-center gap-1.5">
                    <Brain className="size-3.5 text-[#7a5ea8]" /> Stress level
                  </Label>
                  <LevelPicker
                    value={form.stressLevel}
                    onChange={(v) => update("stressLevel", v)}
                    labels={STRESS_LABELS}
                    activeClass="border-[#7a5ea8] bg-[#7a5ea8] text-white shadow-sm"
                  />
                </div>
              </div>

              {/* Period + new product */}
              <div className="flex items-center justify-between rounded-2xl border border-border/80 bg-cream/50 px-4 py-3">
                <div>
                  <Label htmlFor="period-switch" className="cursor-pointer">Period day</Label>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">Hormonal flares often cluster around these days.</p>
                </div>
                <Switch id="period-switch" checked={form.periodDay} onCheckedChange={(v) => update("periodDay", v)} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-product">New product or treatment started? (optional)</Label>
                <Textarea
                  id="new-product"
                  value={form.newProductUsed}
                  onChange={(e) => update("newProductUsed", e.target.value)}
                  placeholder="e.g. Started Minimalist 2% Salicylic Acid Serum"
                  maxLength={120}
                  rows={2}
                  className="min-h-[68px]"
                />
                <p className="text-right text-[10.5px] text-muted-foreground">{form.newProductUsed.length}/120</p>
              </div>

              {formError && (
                <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                  {formError}
                </p>
              )}

              <Button type="submit" size="lg" className="h-12 w-full" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Saving your day…
                  </>
                ) : (
                  <>
                    <Save className="size-4" /> {existingForDate ? "Update this day" : "Save today's log"}
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Chart + stats */}
        <div className="space-y-5">
          {/* Stat strip */}
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {[
              {
                label: "Avg sleep",
                value: stats ? `${stats.avgSleep}h` : "—",
                hint: stats && stats.avgSleep < 6.5 ? "Below ideal — aim for 7h+" : "Restful nights",
                icon: Moon,
                tint: "bg-[#e6ebf8] text-[#4b5f9e]",
              },
              {
                label: "Avg water",
                value: stats ? `${stats.avgWater}L` : "—",
                hint: stats && stats.avgWater < 2 ? "Sip more through the day" : "Well hydrated",
                icon: Droplets,
                tint: "bg-[#e2f1f8] text-[#2f7ca3]",
              },
              {
                label: "Avg breakout",
                value: stats ? `${stats.avgBreakout}/5` : "—",
                hint: stats ? `${stats.flareDays} flare day${stats.flareDays === 1 ? "" : "s"} · ${stats.calmDays} calm` : "From your logs",
                icon: Sparkles,
                tint: "bg-apricot-soft text-[#a6502f]",
              },
              {
                label: "Period-day breakout",
                value: stats?.periodDayAvgBreakout !== null && stats?.periodDayAvgBreakout !== undefined ? `${stats.periodDayAvgBreakout}/5` : "—",
                hint:
                  stats?.periodDayAvgBreakout !== null && stats?.otherDayAvgBreakout !== null && stats?.otherDayAvgBreakout !== undefined
                    ? `vs ${stats.otherDayAvgBreakout}/5 on other days`
                    : "Log period days to compare",
                icon: HeartPulse,
                tint: "bg-[#f1e9f8] text-[#6d4a9c]",
              },
            ].map((stat) => (
              <Card key={stat.label} className="bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", stat.tint)}>
                    <stat.icon className="size-4" />
                  </span>
                </div>
                <p className="mt-2.5 font-display text-[26px] font-semibold leading-none text-ink">{stat.value}</p>
                <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">{stat.hint}</p>
              </Card>
            ))}
          </div>

          {/* Chart */}
          <Card className="bg-white">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Sleep, water &amp; breakouts — last 30 days</CardTitle>
                  <CardDescription>Bars show breakout severity (right axis); lines show sleep hours and water litres (left axis).</CardDescription>
                </div>
                <div className="hidden items-center gap-3 text-[11px] font-medium text-muted-foreground sm:flex">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-accent/70" /> Breakout</span>
                  <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-primary" /> Sleep</span>
                  <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-[#3f8fb8]" /> Water</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {logs === null ? (
                <Skeleton className="h-[300px] w-full" />
              ) : chartData.length === 0 ? (
                <div className="flex h-[300px] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-cream/50 px-6 text-center">
                  <span className="grid size-14 place-items-center rounded-2xl bg-white text-primary shadow-xs">
                    <NotebookPen className="size-6" />
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold text-ink">Your chart starts with your first log</p>
                    <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                      Save today&apos;s entry on the left. After 3 days you&apos;ll unlock pattern insights; after 2 weeks the correlations get genuinely useful.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-[310px] w-full">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eee7dc" vertical={false} />
                        <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#6c7a71" }} tickLine={false} axisLine={{ stroke: "#e8e1d5" }} interval="preserveStartEnd" minTickGap={18} />
                        <YAxis yAxisId="left" domain={[0, 12]} tick={{ fontSize: 11, fill: "#6c7a71" }} tickLine={false} axisLine={false} />
                        <YAxis yAxisId="right" orientation="right" domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: "#c0694f" }} tickLine={false} axisLine={false} />
                        <RechartsTooltip contentStyle={CHART_STYLE} cursor={{ fill: "rgba(15,63,51,0.04)" }} />
                        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} iconType="circle" iconSize={8} />
                        <Bar yAxisId="right" dataKey="Breakout" name="Breakout severity" fill="#e07a5f" fillOpacity={0.62} radius={[6, 6, 0, 0]} barSize={14} />
                        <Line yAxisId="left" type="monotone" dataKey="Sleep" name="Sleep (hours)" stroke="#0f3f33" strokeWidth={2.4} dot={{ r: 2.5, fill: "#0f3f33", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                        <Line yAxisId="left" type="monotone" dataKey="Water" name="Water (litres)" stroke="#3f8fb8" strokeWidth={2.4} strokeDasharray="5 4" dot={{ r: 2.5, fill: "#3f8fb8", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Insights */}
      <Card className="overflow-hidden border-primary/10 bg-white">
        <CardHeader className="bg-hero-glow pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                <Sparkles className="size-3.5" /> Pattern insights
              </p>
              <CardTitle className="mt-1.5 font-display text-[24px] font-semibold">What your last 30 days say</CardTitle>
            </div>
            {insights && (
              <Badge variant="outline" className="bg-white/70">
                <Sparkles className="size-3 text-accent" /> {aiSourceLabel(insights.source)} · {insights.entries} entries
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {insightsLoading ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            </div>
          ) : insightsError ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-8 text-center">
              <p className="text-[13.5px] font-medium text-[#a1362f]">{insightsError}</p>
              <Button size="sm" variant="outline" className="bg-white" onClick={() => setRefreshTick((t) => t + 1)}>
                <RefreshCw className="size-3.5" /> Try again
              </Button>
            </div>
          ) : insights && !insights.hasEnoughData ? (
            <div className="rounded-3xl border border-dashed border-border bg-cream/50 px-6 py-10 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-primary shadow-xs">
                <Lightbulb className="size-6" />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-ink">A few more days of logging unlock insights</h3>
              <p className="mx-auto mt-2 max-w-lg text-[13.5px] leading-relaxed text-muted-foreground">{insights.summary}</p>
              <div className="mx-auto mt-4 h-2 w-56 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (insights.entries / 3) * 100)}%` }} />
              </div>
              <p className="mt-2 text-[11.5px] font-medium text-muted-foreground">{insights.entries}/3 entries so far</p>
            </div>
          ) : insights ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr]">
              {/* Summary + list */}
              <div className="space-y-4">
                <div className="rounded-3xl border border-border/80 bg-cream/60 p-5">
                  <p className="text-[14px] leading-relaxed text-ink/85">{insights.summary}</p>
                </div>
                <div className="space-y-2.5">
                  {insights.insights.map((line, i) => (
                    <div key={i} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-white px-4 py-3">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-pine-soft text-[11px] font-bold text-primary">
                        {i + 1}
                      </span>
                      <p className="text-[13.5px] leading-relaxed text-ink/80">{line}</p>
                    </div>
                  ))}
                </div>
                {insights.correlations.length === 0 && (
                  <p className="flex items-start gap-2 rounded-2xl bg-cream/70 px-4 py-3 text-[12.5px] leading-relaxed text-muted-foreground">
                    <Info className="mt-0.5 size-3.5 shrink-0" />
                    No strong correlation crossed the threshold yet. Keep logging consistently — patterns usually emerge after 10–14 days.
                  </p>
                )}
              </div>

              {/* Correlation cards */}
              {insights.correlations.length > 0 && (
                <div>
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Detected correlations</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {insights.correlations.map((c) => {
                      const style = correlationStyle(c);
                      return (
                        <div key={c.factor} className="flex flex-col rounded-3xl border border-border/80 bg-white p-4">
                          <div className="flex items-start justify-between gap-2">
                            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", style.iconWrap)}>
                              <style.icon className="size-4" />
                            </span>
                            <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider", style.badge)}>
                              {style.label}
                            </span>
                          </div>
                          <h4 className="mt-3 text-[15px] font-semibold leading-snug text-ink">{c.factor}</h4>
                          <Badge variant="outline" className="mt-2 w-fit bg-cream text-[10.5px] capitalize">
                            {c.strength} signal
                          </Badge>
                          <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted-foreground">{c.evidence}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* History table */}
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Recent entries</CardTitle>
              <CardDescription>Your latest logged days. Select a date in the form above to edit any older entry.</CardDescription>
            </div>
            {logs && logs.length > 8 && <Badge variant="outline" className="bg-cream">Showing 8 of {logs.length}</Badge>}
          </div>
        </CardHeader>
        <CardContent>
          {logs === null ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : recentLogs.length === 0 ? (
            <p className="rounded-2xl bg-cream px-4 py-8 text-center text-[13px] text-muted-foreground">
              No entries yet. Your saved days will appear here.
            </p>
          ) : (
            <div className="scroll-slim overflow-x-auto">
              <table className="w-full min-w-[720px] border-separate border-spacing-y-1.5 text-left">
                <thead>
                  <tr className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 pb-1 font-bold">Date</th>
                    <th className="px-3 pb-1 font-bold">Sleep</th>
                    <th className="px-3 pb-1 font-bold">Water</th>
                    <th className="px-3 pb-1 font-bold">Junk</th>
                    <th className="px-3 pb-1 font-bold">Stress</th>
                    <th className="px-3 pb-1 font-bold">Breakout</th>
                    <th className="px-3 pb-1 font-bold">Notes</th>
                    <th className="px-3 pb-1" />
                  </tr>
                </thead>
                <tbody>
                  {recentLogs.map((l) => (
                    <tr key={l._id} className="bg-cream/55 text-[13px] text-ink/80">
                      <td className="rounded-l-2xl px-3 py-2.5 font-semibold text-ink">
                        {formatDate(l.date, { timeZone: "UTC" })}
                        {l.date.slice(0, 10) === todayKey && <span className="ml-2 rounded-full bg-pine-soft px-2 py-0.5 text-[9.5px] font-bold uppercase text-primary">Today</span>}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{l.sleepHours}h</td>
                      <td className="px-3 py-2.5 tabular-nums">{l.waterLiters}L</td>
                      <td className="px-3 py-2.5 tabular-nums">{l.junkFoodLevel}/5</td>
                      <td className="px-3 py-2.5 tabular-nums">{l.stressLevel}/5</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                            l.breakoutSeverity >= 4
                              ? "bg-[#fbe5e2] text-[#a1362f]"
                              : l.breakoutSeverity === 3
                                ? "bg-honey-soft text-[#8a6216]"
                                : "bg-pine-soft text-primary"
                          )}
                        >
                          {l.breakoutSeverity}/5
                        </span>
                      </td>
                      <td className="max-w-[190px] px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {l.periodDay && <span className="rounded-full bg-[#f1e9f8] px-2 py-0.5 text-[10px] font-semibold text-[#6d4a9c]">Period</span>}
                          {l.newProductUsed && <span className="truncate text-[11.5px] text-muted-foreground">{l.newProductUsed}</span>}
                          {!l.periodDay && !l.newProductUsed && <span className="text-muted-foreground/50">—</span>}
                        </div>
                      </td>
                      <td className="rounded-r-2xl px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteLog(l._id)}
                          aria-label={`Delete log for ${formatDate(l.date, { timeZone: "UTC" })}`}
                          className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[#fbe5e2] hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="flex items-start justify-center gap-1.5 px-4 pb-2 text-center text-[11.5px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
        Lifestyle correlations show associations in your own logs, not medical causation. Sudden or severe acne, or scarring, deserves a dermatologist&apos;s visit.
      </p>
    </div>
  );
}
