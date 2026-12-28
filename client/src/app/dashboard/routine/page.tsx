"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Info,
  Layers,
  Lightbulb,
  Loader2,
  Moon,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError } from "@/lib/api";
import type { Product, ProductsResponse, RoutineConflict, RoutineResponse } from "@/lib/types";
import { aiSourceLabel, cn } from "@/lib/utils";

const QUICK_ADDS = [
  "Retinol serum",
  "Vitamin C serum",
  "Salicylic acid 2%",
  "Glycolic acid toner",
  "Benzoyl peroxide 2.5%",
  "Niacinamide 10%",
  "Azelaic acid 10%",
  "Hyaluronic acid",
  "Moisturiser",
  "Sunscreen SPF 50",
  "Gentle cleanser",
  "Clay mask",
];

const SAMPLE_ROUTINE = [
  "The Derma Co 0.3% Retinol Face Serum",
  "The Derma Co 10% Vitamin C Face Serum",
  "Minimalist 2% Salicylic Acid Face Serum",
  "Minimalist 10% Niacinamide Face Serum",
  "Pond's Super Light Gel Moisturiser",
  "Minimalist Lightweight Sunscreen SPF 50 PA++++",
];

const SEVERITY_STYLES: Record<RoutineConflict["severity"], { badge: string; wrap: string; icon: typeof AlertCircle; label: string }> = {
  high: {
    badge: "bg-[#fbe5e2] text-[#a1362f] border-transparent",
    wrap: "border-[#f1c9c3] bg-[#fff8f6]",
    icon: AlertCircle,
    label: "High priority",
  },
  medium: {
    badge: "bg-honey-soft text-[#8a6216] border-transparent",
    wrap: "border-[#f0dfbc] bg-[#fffbf2]",
    icon: Info,
    label: "Worth knowing",
  },
};

export default function RoutinePage() {
  const [items, setItems] = React.useState<string[]>([]);
  const [input, setInput] = React.useState("");
  const [catalogue, setCatalogue] = React.useState<Product[]>([]);
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [result, setResult] = React.useState<RoutineResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const resultRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    apiFetch<{ products: Product[] }>("/products")
      .then((data) => {
        const recommended = apiFetch<ProductsResponse>("/products/recommend?limit=20").then((r) => r.products);
        return recommended.catch(() => [] as Product[]).then((recs) => {
          const seen = new Set<string>();
          return [...recs, ...data.products].filter((p) => {
            if (seen.has(p.name)) return false;
            seen.add(p.name);
            return true;
          });
        });
      })
      .then((list) => setCatalogue(list || []))
      .catch(() => setCatalogue([]));
  }, []);

  const suggestions = React.useMemo(() => {
    const q = input.trim().toLowerCase();
    if (!q) return [];
    const added = new Set(items.map((i) => i.toLowerCase()));
    return catalogue
      .filter((p) => !added.has(p.name.toLowerCase()) && (p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [input, catalogue, items]);

  function addItem(raw: string) {
    const value = raw.replace(/\s+/g, " ").trim().slice(0, 100);
    if (!value) return;
    if (items.length >= 20) {
      toast.error("You can check up to 20 items at once.");
      return;
    }
    if (items.some((i) => i.toLowerCase() === value.toLowerCase())) {
      toast.message(`"${value}" is already in your list.`);
      setInput("");
      return;
    }
    setItems((prev) => [...prev, value]);
    setInput("");
    setShowSuggestions(false);
    inputRef.current?.focus();
  }

  function addMany(list: string[]) {
    setItems((prev) => {
      const seen = new Set(prev.map((i) => i.toLowerCase()));
      const next = [...prev];
      for (const item of list) {
        if (next.length >= 20) break;
        if (!seen.has(item.toLowerCase())) {
          seen.add(item.toLowerCase());
          next.push(item);
        }
      }
      return next;
    });
    setInput("");
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function checkRoutine() {
    if (!items.length) {
      toast.error("Add at least one product or ingredient first.");
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const data = await apiFetch<RoutineResponse>("/routine/check", { method: "POST", body: { items } });
      setResult(data);
      toast.success(data.conflicts.length ? `${data.conflicts.length} potential clash${data.conflicts.length === 1 ? "" : "es"} found — see details below.` : "No conflicts found — your routine looks compatible!");
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : "Could not check your routine. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setChecking(false);
    }
  }

  const highCount = result?.conflicts.filter((c) => c.severity === "high").length ?? 0;
  const mediumCount = result?.conflicts.filter((c) => c.severity === "medium").length ?? 0;

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Ingredient conflict checker</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Is your shelf fighting itself?
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Add every product or active you put on your face. We match it against 25+ evidence-informed rules, flag risky pairings, and sort what belongs in the morning vs night.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="bg-white/70">
            <ShieldCheck className="size-3 text-primary" /> Deterministic rules, not guesswork
          </Badge>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        {/* Builder */}
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                    <Layers className="size-3.5" />
                  </span>
                  Your routine ({items.length}/20)
                </CardTitle>
                <CardDescription className="mt-1">Type an ingredient or pick a product from the catalogue.</CardDescription>
              </div>
              <div className="flex gap-2">
                {items.length > 0 && (
                  <Button variant="ghost" size="sm" className="h-9 text-muted-foreground" onClick={() => { setItems([]); setResult(null); }}>
                    Clear all
                  </Button>
                )}
                <Button variant="outline" size="sm" className="h-9 bg-white" onClick={() => addMany(SAMPLE_ROUTINE)}>
                  <Sparkles className="size-3.5 text-accent" /> Try a sample
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Input */}
            <div className="relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addItem(input);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => window.setTimeout(() => setShowSuggestions(false), 140)}
                    placeholder="e.g. Retinol serum, Vitamin C, Minimalist niacinamide…"
                    className="pl-10"
                    maxLength={100}
                    aria-label="Add a product or ingredient"
                  />
                </div>
                <Button type="submit" className="h-11 shrink-0 px-5" disabled={!input.trim()}>
                  <Plus className="size-4" /> Add
                </Button>
              </form>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-[52px] z-20 overflow-hidden rounded-2xl border border-border bg-[#fffdf9] p-1.5 shadow-lift">
                  {suggestions.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addItem(p.name);
                      }}
                      className="flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-pine-soft"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-ink">{p.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {p.brand} · {p.category} · ₹{p.priceINR}
                        </span>
                      </span>
                      <Plus className="mt-0.5 size-4 shrink-0 text-primary" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Current items */}
            {items.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {items.map((item, index) => (
                  <span
                    key={`${item}-${index}`}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-cream py-1.5 pl-3.5 pr-1.5 text-[12.5px] font-semibold text-ink"
                  >
                    <span className="truncate">{item}</span>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      aria-label={`Remove ${item}`}
                      className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[#fbe5e2] hover:text-destructive"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-cream/60 px-4 py-6 text-center">
                <p className="text-[13.5px] font-medium text-ink/75">Nothing on your shelf yet.</p>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Add your products above, tap a quick-add below, or start with the sample routine.
                </p>
              </div>
            )}

            {/* Quick adds */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Quick add</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ADDS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => addItem(q)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5 text-[12px] font-medium text-ink/70 transition-all hover:border-primary/40 hover:bg-pine-soft hover:text-primary"
                  >
                    <Plus className="size-3" /> {q}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                {error}
              </p>
            )}

            <Button onClick={checkRoutine} size="lg" className="h-12 w-full" disabled={checking || items.length === 0}>
              {checking ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Checking {items.length} item{items.length === 1 ? "" : "s"} for clashes…
                </>
              ) : (
                <>
                  <ShieldAlert className="size-4" /> Check my routine
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Result overview / placeholder */}
        <div ref={resultRef} className="space-y-5 scroll-mt-24">
          {!result && !checking && (
            <Card className="bg-hero-glow overflow-hidden">
              <CardContent className="p-6 sm:p-7">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lift">
                  <ShieldCheck className="size-6" />
                </span>
                <h3 className="mt-4 font-display text-[24px] font-semibold text-ink">How the checker thinks</h3>
                <div className="mt-4 space-y-3">
                  {[
                    { title: "It reads labels, not just names", body: "Choosing “The Derma Co 0.3% Retinol Serum” automatically pulls in retinol from its key ingredients — no need to type the active separately." },
                    { title: "It only flags different products", body: "Two steps of the same product aren't treated as a clash. Conflicts are counted across different items in your list." },
                    { title: "It sorts your AM & PM", body: "You get a clear morning and evening order, what to avoid together, and layering tips from lightest to richest." },
                  ].map((row, i) => (
                    <div key={row.title} className="flex gap-3 rounded-2xl border border-white/70 bg-white/75 p-4 backdrop-blur">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{i + 1}</span>
                      <div>
                        <p className="text-[13.5px] font-semibold text-ink">{row.title}</p>
                        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{row.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-ink/60">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  Patch-test new actives and introduce one at a time. If you are pregnant, breastfeeding or on prescription acne treatment, ask your dermatologist first.
                </p>
              </CardContent>
            </Card>
          )}

          {checking && !result && (
            <Card className="bg-white">
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-primary">
                  <Loader2 className="size-4 animate-spin" /> Cross-checking your routine…
                </div>
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          )}

          {result && (
            <>
              {/* Verdict banner */}
              {result.conflicts.length === 0 ? (
                <Card className="overflow-hidden border-[#c8e0d4] bg-pine-soft">
                  <CardContent className="flex items-start gap-4 p-6">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
                      <CheckCircle2 className="size-6" />
                    </span>
                    <div>
                      <h3 className="font-display text-[22px] font-semibold text-primary">All clear — no conflicts found</h3>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-primary/80">
                        None of the {result.rulesChecked} rules matched a risky pairing across these {result.items.length} item{result.items.length === 1 ? "" : "s"}. Follow the AM / PM schedule below and introduce new products one at a time.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card
                  className={cn(
                    "overflow-hidden",
                    highCount > 0 ? "border-[#f1c9c3] bg-[#fdf3f1]" : "border-[#f0dfbc] bg-[#fffaf0]"
                  )}
                >
                  <CardContent className="flex items-start gap-4 p-6">
                    <span
                      className={cn(
                        "grid size-12 shrink-0 place-items-center rounded-2xl text-white",
                        highCount > 0 ? "bg-[#c9523f]" : "bg-honey"
                      )}
                    >
                      <ShieldAlert className="size-6" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-[22px] font-semibold leading-tight text-ink">
                        {result.conflicts.length} potential clash{result.conflicts.length === 1 ? "" : "es"} found
                      </h3>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink/70">
                        {highCount > 0
                          ? `${highCount} high-priority pairing${highCount === 1 ? "" : "s"} could irritate your barrier or deactivate an active. Adjust as suggested before layering them.`
                          : "Nothing dangerous, but a few pairings are better separated or buffered to keep your barrier happy."}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {highCount > 0 && <Badge variant="destructive">{highCount} high priority</Badge>}
                        {mediumCount > 0 && <Badge variant="honey">{mediumCount} worth knowing</Badge>}
                        <Badge variant="outline" className="bg-white/70">{result.rulesChecked} rules checked</Badge>
                        <Badge variant="outline" className="bg-white/70">
                          <Sparkles className="size-3 text-accent" /> {aiSourceLabel(result.source)}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Conflicts */}
              {result.conflicts.length > 0 && (
                <div className="space-y-3">
                  {result.conflicts.map((conflict, idx) => {
                    const style = SEVERITY_STYLES[conflict.severity];
                    return (
                      <div key={idx} className={cn("rounded-3xl border p-5", style.wrap)}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                "grid size-9 place-items-center rounded-xl",
                                conflict.severity === "high" ? "bg-[#fbe5e2] text-[#a1362f]" : "bg-honey-soft text-[#8a6216]"
                              )}
                            >
                              <style.icon className="size-4.5" />
                            </span>
                            <div>
                              <p className="text-[15px] font-semibold leading-snug text-ink">
                                {conflict.ingredientA} <span className="px-0.5 text-muted-foreground">×</span> {conflict.ingredientB}
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                                Between “{conflict.itemA}” and “{conflict.itemB}”
                              </p>
                            </div>
                          </div>
                          <Badge variant="outline" className={cn("shrink-0", style.badge)}>
                            {style.label}
                          </Badge>
                        </div>
                        <p className="mt-3.5 text-[13.5px] leading-relaxed text-ink/80">{conflict.reason}</p>
                        <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-white/80 px-4 py-3">
                          <Lightbulb className="mt-0.5 size-4 shrink-0 text-honey" />
                          <p className="text-[13px] leading-relaxed text-ink/80">
                            <span className="font-semibold text-ink">What to do: </span>
                            {conflict.recommendation}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Matched items */}
              <Card className="bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[16px]">What we understood from your list</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {result.items.map((item, i) => (
                    <div key={`${item.input}-${i}`} className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-cream/60 px-4 py-2.5">
                      <span className="text-[13px] font-semibold text-ink">{item.label}</span>
                      {item.matchedProduct && (
                        <Badge variant="pine" className="text-[10px]">
                          <CheckCircle2 className="size-3" /> Matched catalogue product
                        </Badge>
                      )}
                      <span className="ml-auto flex flex-wrap gap-1">
                        {item.tokens.length ? (
                          item.tokens.slice(0, 5).map((t) => (
                            <span key={t} className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-medium capitalize text-muted-foreground">
                              {t.replace(/_/g, " ")}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-muted-foreground">No known actives detected</span>
                        )}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* AM / PM schedule + AI advice */}
      {result && (
        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-honey-soft text-[#8a6216]">
                  <Sun className="size-3.5" />
                </span>
                Your AM / PM schedule
              </CardTitle>
              <CardDescription>A sensible order from thinnest to richest. Wait ~30 seconds between layers.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                {/* AM */}
                <div className="rounded-3xl border border-[#f0dfbc] bg-[#fffaf0] p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-xl bg-honey-soft text-[#8a6216]">
                      <Sun className="size-4" />
                    </span>
                    <h4 className="text-[14px] font-semibold text-ink">Morning</h4>
                  </div>
                  {result.schedule.am.length ? (
                    <ol className="mt-3 space-y-2">
                      {result.schedule.am.map((step, i) => (
                        <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink/80">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-[10.5px] font-bold text-[#8a6216]">{i + 1}</span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-3 text-[12.5px] text-muted-foreground">Nothing specific scheduled.</p>
                  )}
                </div>
                {/* PM */}
                <div className="rounded-3xl border border-[#cdd9ec] bg-[#f4f7fc] p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-xl bg-[#e2ebf8] text-[#3f67a3]">
                      <Moon className="size-4" />
                    </span>
                    <h4 className="text-[14px] font-semibold text-ink">Evening</h4>
                  </div>
                  {result.schedule.pm.length ? (
                    <ol className="mt-3 space-y-2">
                      {result.schedule.pm.map((step, i) => (
                        <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink/80">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-[10.5px] font-bold text-[#3f67a3]">{i + 1}</span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-3 text-[12.5px] text-muted-foreground">Nothing specific scheduled.</p>
                  )}
                </div>
                {/* Avoid */}
                <div className="rounded-3xl border border-[#f1c9c3] bg-[#fff7f5] p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-xl bg-[#fbe5e2] text-[#a1362f]">
                      <Ban className="size-4" />
                    </span>
                    <h4 className="text-[14px] font-semibold text-ink">Avoid together</h4>
                  </div>
                  {result.schedule.avoid.length ? (
                    <ul className="mt-3 space-y-2">
                      {result.schedule.avoid.map((step, i) => (
                        <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink/80">
                          <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[#c9523f]" />
                          {step}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-[12.5px] text-muted-foreground">No pairings to avoid — nice and gentle.</p>
                  )}
                </div>
              </div>

              {result.schedule.notes.length > 0 && (
                <div className="rounded-2xl bg-cream/70 px-4 py-3.5">
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Scheduling notes</p>
                  <ul className="space-y-1.5">
                    {result.schedule.notes.map((note, i) => (
                      <li key={i} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-ink/75">
                        <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" /> {note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-pine-soft text-primary">
                    <Sparkles className="size-3.5" />
                  </span>
                  Personalized advice
                </CardTitle>
                <Badge variant="outline" className="bg-cream">
                  {aiSourceLabel(result.source)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-[14px] leading-relaxed text-ink/80">{result.advice.summary}</p>

              {result.advice.cautions.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#a1362f]">
                    <AlertCircle className="size-3.5" /> Cautions
                  </p>
                  <ul className="space-y-2">
                    {result.advice.cautions.map((c, i) => (
                      <li key={i} className="flex items-start gap-2.5 rounded-2xl border border-[#f1c9c3] bg-[#fff8f6] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink/80">
                        <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[#c9523f]" /> {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.advice.layeringTips.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                    <Lightbulb className="size-3.5 text-honey" /> Layering tips
                  </p>
                  <ul className="space-y-2">
                    {result.advice.layeringTips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2.5 rounded-2xl bg-cream/70 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink/80">
                        <span className="mt-1.5 size-1 shrink-0 rounded-full bg-sage" /> {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t border-border/70 pt-4">
                <Button asChild size="sm" variant="outline" className="h-10 bg-white">
                  <Link href="/dashboard/products">Find products under my budget</Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-10 bg-white">
                  <Link href="/dashboard/scan">Scan my skin</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <p className="flex items-start justify-center gap-1.5 px-4 pb-2 text-center text-[11.5px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
        Conflict rules are general skincare guidance and may not cover every formulation. Always patch-test, read product labels, and ask a dermatologist about prescription actives.
      </p>
    </div>
  );
}
