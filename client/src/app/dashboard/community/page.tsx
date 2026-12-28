"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  MessagesSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserRound,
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
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch, ApiClientError } from "@/lib/api";
import type { QuestionDetail, QuestionsListResponse } from "@/lib/types";
import { aiSourceLabel, cn, timeAgo } from "@/lib/utils";

const AVATAR_TINTS = [
  "bg-apricot-soft text-[#a6502f]",
  "bg-pine-soft text-primary",
  "bg-honey-soft text-[#8a6216]",
  "bg-sage-soft text-[#2f6252]",
  "bg-[#efe8f8] text-[#5d3c85]",
  "bg-[#e4f0f7] text-[#2f6f96]",
];

function tintFor(alias: string) {
  let hash = 0;
  for (let i = 0; i < alias.length; i += 1) hash = (hash * 31 + alias.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

const PAGE_SIZE = 6;

export default function CommunityPage() {
  const router = useRouter();
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [data, setData] = React.useState<QuestionsListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  // Ask dialog
  const [askOpen, setAskOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [alias, setAlias] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const [askError, setAskError] = React.useState<string | null>(null);

  /* Debounce search input */
  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (search) params.set("search", search);
    apiFetch<QuestionsListResponse>(`/questions?${params.toString()}`)
      .then((res) => {
        if (!alive) return;
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load community questions.");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [search, page, refreshTick]);

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    setAskError(null);
    if (title.trim().length < 5) {
      setAskError("Give your question a clear title (at least 5 characters).");
      return;
    }
    if (body.trim().length < 10) {
      setAskError("Add a little more detail so people (and the AI) can help — at least 10 characters.");
      return;
    }
    setAsking(true);
    try {
      const res = await apiFetch<{ question: QuestionDetail }>("/questions", {
        method: "POST",
        body: { title: title.trim(), body: body.trim(), alias: alias.trim() || undefined },
      });
      toast.success("Your question is live — the AI answer is ready.");
      setAskOpen(false);
      setTitle("");
      setBody("");
      setAlias("");
      router.push(`/dashboard/community/${res.question.id}`);
    } catch (err) {
      setAskError(err instanceof ApiClientError ? err.message : "Could not post your question. Please try again.");
    } finally {
      setAsking(false);
    }
  }

  const questions = data?.questions ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Community Q&amp;A</p>
          <h2 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Ask anything. Anonymously.
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Every question gets an instant AI answer grounded in skincare basics, then real people add their experience. You post under a generated alias — your name and email never appear.
          </p>
        </div>
        <Button size="lg" className="h-12 self-start px-6 lg:self-auto" onClick={() => { setAskOpen(true); setAskError(null); }}>
          <Plus className="size-4" /> Ask a question
        </Button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {/* Search */}
          <Card className="bg-white">
            <CardContent className="p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search questions — e.g. purging, sunscreen, dark spots…"
                  className="pl-10 pr-10"
                  aria-label="Search community questions"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-ink"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              {search && !loading && data && (
                <p className="mt-3 text-[12.5px] text-muted-foreground">
                  {data.total} result{data.total === 1 ? "" : "s"} for <span className="font-semibold text-ink">“{search}”</span>
                </p>
              )}
            </CardContent>
          </Card>

          {error && (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#f3c9c4] bg-[#fdf0ee] px-5 py-8 text-center">
              <p className="text-[13.5px] font-medium text-[#a1362f]">{error}</p>
              <Button size="sm" variant="outline" className="bg-white" onClick={() => setRefreshTick((t) => t + 1)}>
                Try again
              </Button>
            </div>
          )}

          {/* List */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-3xl border border-border/80 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-10 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                  <Skeleton className="mt-4 h-6 w-4/5" />
                  <Skeleton className="mt-2.5 h-4 w-full" />
                  <Skeleton className="mt-1.5 h-4 w-2/3" />
                  <Skeleton className="mt-4 h-12 w-full rounded-2xl" />
                </div>
              ))}
            </div>
          ) : questions.length === 0 ? (
            !error && (
              <div className="rounded-3xl border border-dashed border-border bg-white px-6 py-14 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-cream text-muted-foreground">
                  <MessagesSquare className="size-6" />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                  {search ? "No questions match that search" : "No questions yet"}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
                  {search
                    ? "Try a shorter or more general phrase, or ask it yourself — the AI will answer right away."
                    : "Be the first to ask. Your alias keeps you anonymous."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {search && (
                    <Button variant="outline" size="sm" className="bg-white" onClick={() => { setSearchInput(""); setSearch(""); }}>
                      Clear search
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setAskOpen(true)}>
                    <Plus className="size-3.5" /> Ask a question
                  </Button>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4">
              {questions.map((q) => (
                <article key={q.id} className="card-hover rounded-3xl border border-border/80 bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold", tintFor(q.alias))}>
                        {q.alias.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-[13px] font-semibold text-ink">{q.alias}</p>
                        <p className="text-[11.5px] text-muted-foreground">{timeAgo(q.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {q.isOwner && <Badge variant="pine">Your question</Badge>}
                      <Badge variant="outline" className="bg-cream">
                        <MessageCircle className="size-3" /> {q.repliesCount} {q.repliesCount === 1 ? "reply" : "replies"}
                      </Badge>
                    </div>
                  </div>

                  <Link href={`/dashboard/community/${q.id}`} className="group mt-4 block">
                    <h3 className="text-[19px] font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-primary sm:text-[21px]">
                      {q.title}
                    </h3>
                  </Link>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground line-clamp-2">{q.body}</p>

                  <div className="mt-4 rounded-2xl border border-border/70 bg-cream/60 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-primary">
                        <Bot className="size-3.5 text-accent" /> AI answer · {aiSourceLabel(q.aiSource)}
                      </p>
                      <Link
                        href={`/dashboard/community/${q.id}`}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
                      >
                        Read &amp; reply <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink/75 line-clamp-2">{q.aiAnswer}</p>
                  </div>
                </article>
              ))}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between rounded-3xl border border-border/80 bg-white px-4 py-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="size-4" /> Previous
                  </Button>
                  <span className="text-[12.5px] font-medium text-muted-foreground">
                    Page <span className="font-bold text-ink">{data?.page ?? page}</span> of {totalPages}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Side column */}
        <aside className="space-y-5">
          <Card className="border-primary/15 bg-primary text-primary-foreground">
            <CardContent className="space-y-4 p-6">
              <span className="grid size-11 place-items-center rounded-2xl bg-white/12 text-honey">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h3 className="font-display text-[21px] font-semibold text-white">Anonymous by design</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/70">
                  You appear as a generated alias like “CalmFern#2041”. Your name, email and city are never shown in the community.
                </p>
              </div>
              <ul className="space-y-2.5 text-[12.5px] text-white/80">
                {[
                  "An AI answer appears the moment you post",
                  "Community replies add lived experience",
                  "Edit or delete your own questions anytime",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-honey" /> {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <UserRound className="size-4 text-primary" /> Community guidelines
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-[13px] leading-relaxed text-ink/75">
              <p>Share what worked for you, not prescriptions for someone else. Skin is personal.</p>
              <p>No hate, no product spam, no sharing someone&apos;s photos or personal details.</p>
              <p className="rounded-2xl bg-cream/70 px-3.5 py-3 text-[12px] text-muted-foreground">
                Answers here are peer experiences and AI-generated education — not a doctor&apos;s diagnosis. For severe, painful or spreading symptoms, please see a dermatologist.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-hero-glow">
            <CardContent className="p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">Popular topics</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["purging", "sunscreen", "dark spots", "salicylic acid", "dryness", "beard"].map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSearchInput(topic)}
                    className="cursor-pointer rounded-full border border-white/80 bg-white/80 px-3 py-1.5 text-[12px] font-medium text-ink/75 backdrop-blur transition-colors hover:border-primary/30 hover:text-primary"
                  >
                    #{topic}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Ask dialog */}
      <Dialog open={askOpen} onOpenChange={(v) => { if (!asking) setAskOpen(v); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Ask the community</DialogTitle>
            <DialogDescription>
              An AI answer is generated instantly; the community can reply afterwards. You&apos;ll stay anonymous.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitQuestion} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="q-title">Question title</Label>
              <Input
                id="q-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Is salicylic acid safe with niacinamide?"
                maxLength={140}
                autoFocus
              />
              <p className="text-right text-[10.5px] text-muted-foreground">{title.length}/140</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-body">Details</Label>
              <Textarea
                id="q-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Your skin type, what you're using, what you've noticed, and what you'd like to know…"
                rows={5}
                maxLength={3000}
                className="min-h-[130px]"
              />
              <p className="text-right text-[10.5px] text-muted-foreground">{body.length}/3000</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-alias">
                Display alias <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="q-alias"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Leave blank and we'll generate one"
                maxLength={40}
              />
            </div>
            {askError && (
              <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                {askError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" className="bg-white" disabled={asking} onClick={() => setAskOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={asking}>
                {asking ? (
                  <>
                    <Sparkles className="size-4 animate-pulse" /> Getting your AI answer…
                  </>
                ) : (
                  <>
                    <Send className="size-4" /> Post question
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
