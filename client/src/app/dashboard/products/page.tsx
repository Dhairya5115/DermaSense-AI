"use client";

import * as React from "react";
import {
  BadgeIndianRupee,
  Check,
  Droplets,
  FlaskConical,
  Info,
  Leaf,
  Loader2,
  RefreshCw,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wand2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError } from "@/lib/api";
import type { Product, ProductsResponse, SkinType } from "@/lib/types";
import { cn, formatINR, titleCase } from "@/lib/utils";

const SKIN_TYPES: Array<{ value: SkinType | "all"; label: string }> = [
  { value: "all", label: "Any skin" },
  { value: "oily", label: "Oily" },
  { value: "dry", label: "Dry" },
  { value: "combination", label: "Combination" },
  { value: "normal", label: "Normal" },
  { value: "sensitive", label: "Sensitive" },
];

const BUDGETS = [
  { value: 300, label: "Under ₹300", hint: "Pharmacy & budget" },
  { value: 500, label: "Under ₹500", hint: "Sweet spot" },
  { value: 1000, label: "Under ₹1000", hint: "Full range" },
  { value: 5000, label: "Premium", hint: "No limit" },
];

const CATEGORIES = ["All", "Cleanser", "Serum", "Moisturizer", "Sunscreen", "Treatment", "Hair & Beard"];

const CONCERNS: Array<{ value: string; label: string }> = [
  { value: "any", label: "Any concern" },
  { value: "acne", label: "Acne & bumps" },
  { value: "oiliness", label: "Oiliness" },
  { value: "dryness", label: "Dryness" },
  { value: "dark spots", label: "Dark spots & marks" },
  { value: "dullness", label: "Dullness" },
  { value: "pigmentation", label: "Pigmentation" },
  { value: "tanning", label: "Tanning" },
  { value: "pores", label: "Large pores" },
  { value: "blackheads", label: "Blackheads" },
  { value: "ageing", label: "Fine lines & ageing" },
  { value: "sensitive", label: "Sensitivity & redness" },
  { value: "dandruff", label: "Dandruff" },
];

const CATEGORY_STYLE: Record<string, { icon: React.ComponentType<{ className?: string }>; tint: string; grad: string }> = {
  Cleanser: { icon: Droplets, tint: "bg-[#e4f0f7] text-[#2f6f96]", grad: "from-[#e7f2f8] to-[#f7fbfd]" },
  Serum: { icon: FlaskConical, tint: "bg-apricot-soft text-[#a6502f]", grad: "from-[#fdeee7] to-[#fffaf7]" },
  Moisturizer: { icon: Leaf, tint: "bg-pine-soft text-primary", grad: "from-[#e6efeb] to-[#f8fbfa]" },
  Sunscreen: { icon: Sun, tint: "bg-honey-soft text-[#8a6216]", grad: "from-[#fdf3dd] to-[#fffdf8]" },
  Treatment: { icon: Wand2, tint: "bg-[#efe8f8] text-[#5d3c85]", grad: "from-[#f1eaf9] to-[#fbf9fd]" },
  "Hair & Beard": { icon: Scissors, tint: "bg-sage-soft text-[#2f6252]", grad: "from-[#e8f1ee] to-[#f8fbfa]" },
};

function matchTone(score: number) {
  if (score >= 85) return { text: "text-primary", bg: "bg-pine-soft", ring: "#0f3f33", label: "Excellent match" };
  if (score >= 70) return { text: "text-[#8a6216]", bg: "bg-honey-soft", ring: "#d99a2b", label: "Strong match" };
  if (score >= 55) return { text: "text-[#a6502f]", bg: "bg-apricot-soft", ring: "#e07a5f", label: "Good match" };
  return { text: "text-muted-foreground", bg: "bg-secondary", ring: "#9aa59f", label: "Fair match" };
}

function ProductCard({ product }: { product: Product }) {
  const style = CATEGORY_STYLE[product.category] ?? CATEGORY_STYLE.Serum;
  const score = product.matchScore ?? 0;
  const tone = matchTone(score);
  const initials = product.brand
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

  return (
    <article className="card-hover flex flex-col overflow-hidden rounded-3xl border border-border/80 bg-white">
      {/* Visual header */}
      <div className={cn("relative h-[116px] overflow-hidden bg-gradient-to-br px-5 py-4", style.grad)}>
        <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative flex items-start justify-between">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink/45">{product.brand}</p>
            <span className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold", style.tint)}>
              <style.icon className="size-3" /> {product.category}
            </span>
          </div>
          <span className="grid size-11 place-items-center rounded-2xl border border-white/80 bg-white/80 font-display text-[15px] font-semibold text-ink/60 shadow-xs backdrop-blur">
            {initials || "DS"}
          </span>
        </div>
        <p className="absolute bottom-[-10px] right-4 font-display text-[64px] font-semibold leading-none text-ink/[0.05]">{product.brand.slice(0, 1)}</p>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold leading-snug text-ink line-clamp-2">{product.name}</h3>
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="font-display text-[22px] font-semibold leading-none text-ink">{formatINR(product.priceINR)}</span>
              {product.budgetTier && (
                <span className="rounded-full bg-cream px-2 py-0.5 text-[10.5px] font-semibold text-muted-foreground">{product.budgetTier}</span>
              )}
            </p>
          </div>
          {/* Match ring */}
          <div className="relative grid size-[58px] shrink-0 place-items-center" title={`${tone.label} · ${score}%`}>
            <svg viewBox="0 0 60 60" className="size-full -rotate-90">
              <circle cx="30" cy="30" r="25" fill="none" stroke="#efe9df" strokeWidth="5.5" />
              <circle
                cx="30"
                cy="30"
                r="25"
                fill="none"
                stroke={tone.ring}
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 25}
                strokeDashoffset={2 * Math.PI * 25 * (1 - score / 100)}
              />
            </svg>
            <div className="absolute text-center">
              <span className="block text-[15px] font-bold leading-none text-ink">{score}</span>
              <span className="block text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">match</span>
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {product.keyIngredients.slice(0, 4).map((ing) => (
            <span key={ing} className="rounded-full border border-border/80 bg-cream/70 px-2.5 py-1 text-[10.5px] font-medium text-ink/70">
              {ing}
            </span>
          ))}
        </div>

        <p className="mt-3.5 text-[12.5px] leading-relaxed text-muted-foreground">{product.whyItWorks}</p>

        {product.whyThisProduct && (
          <div className="mt-3.5 rounded-2xl border border-border/70 bg-cream/60 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-accent">
              <Sparkles className="size-3" /> Why this pick for you
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink/75">{product.whyThisProduct}</p>
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          <div className="flex flex-wrap gap-1">
            {product.targetSkinTypes.slice(0, 5).map((t) => (
              <span key={t} className="rounded-full bg-pine-soft/70 px-2 py-0.5 text-[10px] font-semibold capitalize text-primary">
                {t}
              </span>
            ))}
          </div>
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold", tone.bg, tone.text)}>
            <Check className="size-3" /> {tone.label}
          </span>
        </div>
      </div>
    </article>
  );
}

export default function ProductsPage() {
  const { user } = useAuth();
  const [skinType, setSkinType] = React.useState<SkinType | "all">("all");
  const [budget, setBudget] = React.useState<number>(500);
  const [category, setCategory] = React.useState<string>("All");
  const [concern, setConcern] = React.useState<string>("any");
  const [data, setData] = React.useState<ProductsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [initialized, setInitialized] = React.useState(false);

  /* Default the skin type filter to the user's saved profile. */
  React.useEffect(() => {
    if (!initialized && user) {
      if (user.skinType) setSkinType(user.skinType);
      setInitialized(true);
    }
  }, [user, initialized]);

  React.useEffect(() => {
    if (!initialized) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (skinType !== "all") params.set("skinType", skinType);
    params.set("maxBudget", String(budget));
    if (category !== "All") params.set("category", category);
    if (concern !== "any") params.set("concern", concern);
    params.set("limit", "24");

    apiFetch<ProductsResponse>(`/products/recommend?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load recommendations.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [skinType, budget, category, concern, initialized, refreshTick]);

  const activeFilters = (skinType !== "all" ? 1 : 0) + (category !== "All" ? 1 : 0) + (concern !== "any" ? 1 : 0);

  function resetFilters() {
    setSkinType("all");
    setBudget(1000);
    setCategory("All");
    setConcern("any");
  }

  const concernLabel = CONCERNS.find((c) => c.value === concern)?.label;

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Budget product finder</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Effective skincare that respects your budget.
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Hand-picked Indian pharmacy and D2C products from ₹199 to ₹899. Every pick is scored against your skin type and concern, with a plain-language reason why it made the list.
          </p>
        </div>
        <Badge variant="outline" className="self-start bg-white/70 lg:self-auto">
          <BadgeIndianRupee className="size-3 text-primary" /> Prices are indicative MRPs
        </Badge>
      </div>

      {/* Filters */}
      <Card className="bg-white">
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
              <SlidersHorizontal className="size-4 text-primary" /> Filters
              {activeFilters > 0 && <Badge variant="pine">{activeFilters} active</Badge>}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-semibold text-primary hover:underline"
            >
              <RefreshCw className="size-3.5" /> Reset filters
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Skin type */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Skin type {user?.skinType && skinType === user.skinType && <span className="ml-1 normal-case tracking-normal text-primary">· from your profile</span>}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SKIN_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setSkinType(t.value)}
                    className={cn(
                      "cursor-pointer rounded-full border px-3.5 py-2 text-[12.5px] font-semibold transition-all",
                      skinType === t.value
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-white text-ink/70 hover:border-primary/40"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Budget */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Budget per product</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {BUDGETS.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setBudget(b.value)}
                    className={cn(
                      "cursor-pointer rounded-2xl border px-3 py-2 text-left transition-all",
                      budget === b.value
                        ? "border-primary bg-pine-soft text-primary shadow-xs"
                        : "border-border bg-white text-ink hover:border-primary/40"
                    )}
                  >
                    <span className="block text-[12.5px] font-semibold">{b.label}</span>
                    <span className="mt-0.5 block text-[10.5px] text-muted-foreground">{b.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Category</p>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <span className="flex items-center gap-2">
                    <Search className="size-4 text-muted-foreground" />
                    <SelectValue placeholder="All categories" />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Concern */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Primary concern</p>
              <Select value={concern} onValueChange={setConcern}>
                <SelectTrigger>
                  <span className="flex items-center gap-2">
                    <Sparkles className="size-4 text-accent" />
                    <SelectValue placeholder="Any concern" />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {CONCERNS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {(category !== "All" || concern !== "any") && (
            <div className="flex flex-wrap gap-2">
              {category !== "All" && (
                <button type="button" onClick={() => setCategory("All")} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-pine-soft px-3 py-1.5 text-[11.5px] font-semibold text-primary">
                  {category} <X className="size-3" />
                </button>
              )}
              {concern !== "any" && (
                <button type="button" onClick={() => setConcern("any")} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-apricot-soft px-3 py-1.5 text-[11.5px] font-semibold text-[#a6502f]">
                  {concernLabel} <X className="size-3" />
                </button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-display text-[22px] font-semibold text-ink">
            {loading ? "Finding your best matches…" : `${data?.count ?? 0} pick${data?.count === 1 ? "" : "s"} for you`}
          </h3>
          {!loading && data && (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {skinType === "all" ? "Any skin type" : `${titleCase(skinType)} skin`}
              {" · "}under {formatINR(data.filters.maxBudget)}
              {category !== "All" ? ` · ${category}` : ""}
              {concern !== "any" ? ` · ${concernLabel}` : ""}
              {" · "}
              {data.totalInBudget} product{data.totalInBudget === 1 ? "" : "s"} in budget
            </p>
          )}
        </div>
        <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
          <Info className="size-3.5" /> Match score blends skin-type fit, concern overlap and value
        </p>
      </div>

      {error && (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-8 text-center">
          <p className="text-[13.5px] font-medium text-[#a1362f]">{error}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={() => setRefreshTick((t) => t + 1)}>
            <RefreshCw className="size-3.5" /> Try again
          </Button>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-3xl border border-border/80 bg-white">
              <Skeleton className="h-[116px] w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-5/6" />
                <Skeleton className="h-20 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : data && data.products.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      ) : (
        !error && (
          <div className="rounded-3xl border border-dashed border-border bg-white px-6 py-14 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-cream text-muted-foreground">
              <Search className="size-6" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-ink">No products match that combination</h3>
            <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
              Try raising the budget, switching the category to “All”, or clearing the concern filter. We add new products regularly.
            </p>
            <Button variant="outline" size="sm" className="mt-5 bg-white" onClick={resetFilters}>
              <RefreshCw className="size-3.5" /> Reset filters
            </Button>
          </div>
        )
      )}

      <p className="flex items-start justify-center gap-1.5 px-4 pb-2 text-center text-[11.5px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
        Recommendations are educational suggestions, not medical advice or brand endorsements. Patch-test new products and introduce one active at a time.
      </p>
    </div>
  );
}
