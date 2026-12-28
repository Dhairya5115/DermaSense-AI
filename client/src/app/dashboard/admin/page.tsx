"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Droplets,
  FlaskConical,
  IndianRupee,
  Info,
  Lock,
  MapPin,
  MessagesSquare,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Users,
  Waves,
} from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError } from "@/lib/api";
import type { AdminAnalytics } from "@/lib/types";
import { cn, formatDate, getInitials, timeAgo, titleCase } from "@/lib/utils";

const CONCERN_COLORS = {
  acne: "#e07a5f",
  oiliness: "#e9b44c",
  dryness: "#5b8fd1",
};

const SKIN_TYPE_COLORS: Record<string, string> = {
  oily: "#e9b44c",
  dry: "#5b8fd1",
  combination: "#e07a5f",
  normal: "#7fa99b",
  sensitive: "#9a7bc0",
  "Not set": "#c9c2b5",
};

const CHART_TOOLTIP_STYLE = { borderRadius: 14, border: "1px solid #e8e1d5", background: "#fffdf9", fontSize: 12 };

const SKIN_BADGE: Record<string, string> = {
  oily: "bg-honey-soft text-[#8a6216]",
  dry: "bg-[#e4eef9] text-[#2f5f96]",
  combination: "bg-apricot-soft text-[#a6502f]",
  normal: "bg-sage-soft text-[#2f6252]",
  sensitive: "bg-[#efe8f8] text-[#5d3c85]",
};

export default function AdminPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [data, setData] = React.useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    setLoading(true);
    setError(null);
    apiFetch<AdminAnalytics>("/admin/analytics")
      .then((res) => {
        if (!alive) return;
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load admin analytics.");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isAdmin, refreshTick]);

  function refresh() {
    setRefreshTick((t) => t + 1);
    toast.message("Refreshing analytics…");
  }

  /* Non-admin role gate */
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-white p-8 text-center shadow-soft">
        <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-honey-soft text-[#8a6216]">
          <Lock className="size-7" />
        </span>
        <h2 className="mt-5 font-display text-[26px] font-semibold text-ink">Admins only</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          The analytics workspace is restricted to DermaSense administrators. If you need access for a clinic or study, ask an admin to upgrade your role.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline" className="bg-white">
            <Link href="/dashboard">Back to overview</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/products">Open product finder</Link>
          </Button>
        </div>
        <p className="mt-5 rounded-2xl bg-cream px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
          For this demo, sign in with <span className="font-semibold text-ink">admin@dermasense.in</span> / <span className="font-semibold text-ink">Admin@1234</span>.
        </p>
      </div>
    );
  }

  const totals = data?.totals;
  const statCards = [
    {
      label: "Total users",
      value: totals ? totals.users : null,
      hint: totals ? "Registered member accounts" : "",
      icon: Users,
      tint: "bg-pine-soft text-primary",
    },
    {
      label: "Scans analysed",
      value: totals ? totals.scans : null,
      hint: totals ? `${totals.acneScans} flagged acne · ${totals.oilinessScans} oily · ${totals.drynessScans} dry` : "",
      icon: ScanFace,
      tint: "bg-apricot-soft text-[#a6502f]",
    },
    {
      label: "Avg. skin score",
      value: totals ? (totals.averageSkinScore !== null ? totals.averageSkinScore : "—") : null,
      suffix: totals && totals.averageSkinScore !== null ? "/ 100" : "",
      hint: "Across all scans on the platform",
      icon: Activity,
      tint: "bg-sage-soft text-[#2f6252]",
    },
    {
      label: "Diary entries",
      value: totals ? totals.logs : null,
      hint: "Lifestyle + breakout logs recorded",
      icon: FlaskConical,
      tint: "bg-honey-soft text-[#8a6216]",
    },
    {
      label: "Community questions",
      value: totals ? totals.questions : null,
      hint: "Each with an AI starting answer",
      icon: MessagesSquare,
      tint: "bg-[#e4f0f7] text-[#2f6f96]",
    },
    {
      label: "Mole logs",
      value: totals ? totals.moles : null,
      hint: "Timestamped tracking photos",
      icon: Stethoscope,
      tint: "bg-[#efe8f8] text-[#5d3c85]",
    },
  ];

  const skinTotal = (data?.skinTypeDistribution ?? []).reduce((sum, d) => sum + d.value, 0);
  const topCity = data?.issuesByCity[0];
  const topCityConcern = topCity
    ? topCity.acne >= topCity.oiliness && topCity.acne >= topCity.dryness
      ? { label: "acne", count: topCity.acne, color: CONCERN_COLORS.acne }
      : topCity.oiliness >= topCity.dryness
        ? { label: "oiliness", count: topCity.oiliness, color: CONCERN_COLORS.oiliness }
        : { label: "dryness", count: topCity.dryness, color: CONCERN_COLORS.dryness }
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
            <ShieldCheck className="size-3.5" /> Admin workspace
          </p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Platform analytics
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Aggregated, anonymised insight into how people across India are using DermaSense — skin types, concern patterns by city and age group, and growth.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {data && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/70 px-3 py-1.5 text-[11.5px] font-medium text-muted-foreground">
              <Sparkles className="size-3 text-accent" /> Updated {timeAgo(data.generatedAt)}
            </span>
          )}
          <Button variant="outline" size="sm" className="h-10 bg-white px-4" onClick={refresh} disabled={loading}>
            <RefreshCw className={cn("size-4", loading && "animate-spin")} /> Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-[13.5px] font-medium text-[#a1362f]">{error}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={() => setRefreshTick((t) => t + 1)}>
            Try again
          </Button>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {statCards.map((stat) => (
          <Card key={stat.label} className="card-hover bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", stat.tint)}>
                <stat.icon className="size-4" />
              </span>
            </div>
            {loading && stat.value === null ? (
              <Skeleton className="mt-3 h-9 w-20" />
            ) : (
              <p className="mt-3 font-display text-[34px] font-semibold leading-none text-ink">
                {stat.value ?? "—"}
                {stat.suffix && stat.value !== "—" && <span className="ml-1 text-sm font-medium text-muted-foreground">{stat.suffix}</span>}
              </p>
            )}
            <p className="mt-2 text-[11.5px] leading-snug text-muted-foreground">{stat.hint}</p>
          </Card>
        ))}
      </div>

      {/* Highlight strip */}
      {data && !loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-center gap-3.5 rounded-3xl border border-border/80 bg-white px-5 py-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-apricot-soft text-[#a6502f]">
              <MapPin className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Most flagged city</p>
              <p className="truncate text-[15px] font-semibold text-ink">
                {topCity ? topCity.city : "No scans yet"}
                {topCity && (
                  <span className="ml-2 text-[12px] font-medium text-muted-foreground">
                    {topCity.total} flagged scan{topCity.total === 1 ? "" : "s"}
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3.5 rounded-3xl border border-border/80 bg-white px-5 py-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-honey-soft text-[#8a6216]">
              <TrendingUp className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Top concern there</p>
              <p className="truncate text-[15px] font-semibold capitalize text-ink">
                {topCityConcern ? `${topCityConcern.label} · ${topCityConcern.count} scan${topCityConcern.count === 1 ? "" : "s"}` : "—"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3.5 rounded-3xl border border-border/80 bg-white px-5 py-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-pine-soft text-primary">
              <IndianRupee className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Most common skin type</p>
              <p className="truncate text-[15px] font-semibold capitalize text-ink">
                {data.skinTypeDistribution[0]
                  ? `${data.skinTypeDistribution[0].name} · ${data.skinTypeDistribution[0].value} user${data.skinTypeDistribution[0].value === 1 ? "" : "s"}`
                  : "Not enough data"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts row: city + skin type */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.45fr_1fr]">
        {/* Issues by city */}
        <Card className="bg-white">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                    <BarChart3 className="size-3.5" />
                  </span>
                  Skin concerns by city
                </CardTitle>
                <CardDescription>Scans flagging each concern (a scan can flag more than one).</CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: CONCERN_COLORS.acne }} /> Acne</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: CONCERN_COLORS.oiliness }} /> Oiliness</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: CONCERN_COLORS.dryness }} /> Dryness</span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[320px] w-full" />
            ) : data && data.issuesByCity.length > 0 ? (
              <div className="h-[330px] w-full">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.issuesByCity}
                      layout="vertical"
                      margin={{ top: 4, right: 12, left: 4, bottom: 0 }}
                      barCategoryGap="26%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee7dc" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#6c7a71" }} tickLine={false} axisLine={{ stroke: "#e8e1d5" }} />
                      <YAxis
                        type="category"
                        dataKey="city"
                        width={96}
                        tick={{ fontSize: 11.5, fill: "#33443b", fontWeight: 600 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "rgba(15,63,51,0.04)" }} />
                      <Bar dataKey="acne" name="Acne" stackId="concerns" fill={CONCERN_COLORS.acne} barSize={16} radius={[0, 0, 0, 0]} />
                      <Bar dataKey="oiliness" name="Oiliness" stackId="concerns" fill={CONCERN_COLORS.oiliness} barSize={16} />
                      <Bar dataKey="dryness" name="Dryness" stackId="concerns" fill={CONCERN_COLORS.dryness} barSize={16} radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            ) : (
              <div className="grid h-[320px] place-items-center rounded-3xl border border-dashed border-border bg-cream/50 px-6 text-center">
                <div>
                  <ScanFace className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-3 text-[13.5px] font-medium text-ink/75">No scan concerns flagged yet</p>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">As users take scans, city-level patterns will appear here.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Skin type distribution */}
        <Card className="bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-apricot-soft text-[#a6502f]">
                <Droplets className="size-3.5" />
              </span>
              Skin type mix
            </CardTitle>
            <CardDescription>Self-reported skin type across all member profiles.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[320px] w-full" />
            ) : data && skinTotal > 0 ? (
              <div>
                <div className="relative h-[200px] w-full">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.skinTypeDistribution}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={86}
                          paddingAngle={3}
                          stroke="#fffdf9"
                          strokeWidth={2}
                        >
                          {data.skinTypeDistribution.map((entry) => (
                            <Cell key={entry.name} fill={SKIN_TYPE_COLORS[entry.name] ?? "#c9c2b5"} />
                          ))}
                        </Pie>
                        <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-[28px] font-semibold leading-none text-ink">{skinTotal}</span>
                    <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">members</span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {data.skinTypeDistribution.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between gap-2 rounded-xl bg-cream/70 px-3 py-2">
                      <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-medium capitalize text-ink/80">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: SKIN_TYPE_COLORS[entry.name] ?? "#c9c2b5" }} />
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="shrink-0 text-[12px] font-bold tabular-nums text-ink">
                        {entry.value}
                        <span className="ml-1 font-medium text-muted-foreground">{Math.round((entry.value / skinTotal) * 100)}%</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid h-[320px] place-items-center rounded-3xl border border-dashed border-border bg-cream/50 px-6 text-center">
                <div>
                  <Users className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-3 text-[13.5px] font-medium text-ink/75">No member profiles yet</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Age group + recent users */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1.25fr]">
        <Card className="bg-white">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-honey-soft text-[#8a6216]">
                    <Waves className="size-3.5" />
                  </span>
                  Concerns by age group
                </CardTitle>
                <CardDescription>Flagged concerns per scan, split by member age band.</CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: CONCERN_COLORS.acne }} /> Acne</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: CONCERN_COLORS.oiliness }} /> Oil</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: CONCERN_COLORS.dryness }} /> Dry</span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[290px] w-full" />
            ) : data && data.issuesByAgeGroup.length > 0 ? (
              <div className="h-[290px] w-full">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.issuesByAgeGroup} margin={{ top: 8, right: 4, left: -20, bottom: 0 }} barCategoryGap="28%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee7dc" vertical={false} />
                      <XAxis
                        dataKey="ageGroup"
                        tick={{ fontSize: 11, fill: "#4b5a51" }}
                        tickLine={false}
                        axisLine={{ stroke: "#e8e1d5" }}
                        interval={0}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6c7a71" }} tickLine={false} axisLine={false} />
                      <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "rgba(15,63,51,0.04)" }} />
                      <Bar dataKey="acne" name="Acne" stackId="age" fill={CONCERN_COLORS.acne} barSize={26} />
                      <Bar dataKey="oiliness" name="Oiliness" stackId="age" fill={CONCERN_COLORS.oiliness} barSize={26} />
                      <Bar dataKey="dryness" name="Dryness" stackId="age" fill={CONCERN_COLORS.dryness} barSize={26} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            ) : (
              <div className="grid h-[290px] place-items-center rounded-3xl border border-dashed border-border bg-cream/50 px-6 text-center">
                <div>
                  <BarChart3 className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-3 text-[13.5px] font-medium text-ink/75">No age-group data yet</p>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">Age bands are filled from member profiles as scans arrive.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                    <Users className="size-3.5" />
                  </span>
                  Newest members
                </CardTitle>
                <CardDescription>The 7 most recent accounts. Email addresses are visible to admins only.</CardDescription>
              </div>
              <Badge variant="outline" className="bg-cream">
                <Lock className="size-3" /> Admin-only view
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-2xl" />
                ))}
              </div>
            ) : data && data.recentUsers.length > 0 ? (
              <div className="scroll-slim overflow-x-auto">
                <table className="w-full min-w-[560px] border-separate border-spacing-y-1.5 text-left">
                  <thead>
                    <tr className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 pb-1 font-bold">Member</th>
                      <th className="px-3 pb-1 font-bold">City</th>
                      <th className="px-3 pb-1 font-bold">Age</th>
                      <th className="px-3 pb-1 font-bold">Skin type</th>
                      <th className="px-3 pb-1 font-bold">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentUsers.map((u) => (
                      <tr key={u.id} className="bg-cream/55 text-[12.5px] text-ink/80">
                        <td className="rounded-l-2xl px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[10.5px] font-bold text-primary shadow-xs">
                              {getInitials(u.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-ink">{u.name}</p>
                              <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">{u.city}</td>
                        <td className="px-3 py-2.5 tabular-nums">{u.age ?? "—"}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-1 text-[10.5px] font-bold capitalize",
                              SKIN_BADGE[u.skinType] ?? "bg-secondary text-muted-foreground"
                            )}
                          >
                            {titleCase(u.skinType)}
                          </span>
                        </td>
                        <td className="rounded-r-2xl px-3 py-2.5">
                          <span className="block text-[12px] font-medium text-ink/75">{formatDate(u.createdAt)}</span>
                          <span className="block text-[10.5px] text-muted-foreground">{timeAgo(u.createdAt)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid h-[200px] place-items-center rounded-3xl border border-dashed border-border bg-cream/50 px-6 text-center">
                <div>
                  <Users className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-3 text-[13.5px] font-medium text-ink/75">No members yet</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="flex items-start justify-center gap-1.5 px-4 pb-2 text-center text-[11.5px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
        Aggregates are computed live from anonymised scan tags (acne ≥ 42, oiliness ≥ 46, dryness ≥ 42) and member profiles. Small groups can show noisy patterns — interpret directionally, not clinically.
      </p>
    </div>
  );
}
