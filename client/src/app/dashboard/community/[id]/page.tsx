"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Info,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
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
import { aiSourceLabel, cn, formatDate, timeAgo } from "@/lib/utils";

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

export default function QuestionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();
  const { user } = useAuth();

  const [question, setQuestion] = React.useState<QuestionDetail | null>(null);
  const [related, setRelated] = React.useState<QuestionsListResponse["questions"]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [retryTick, setRetryTick] = React.useState(0);

  // Reply form
  const [replyBody, setReplyBody] = React.useState("");
  const [replyAlias, setReplyAlias] = React.useState("");
  const [replying, setReplying] = React.useState(false);
  const [replyError, setReplyError] = React.useState<string | null>(null);

  // Edit dialog
  const [editOpen, setEditOpen] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState("");
  const [editBody, setEditBody] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);
  const [editError, setEditError] = React.useState<string | null>(null);

  // Delete dialog
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    setError(null);
    apiFetch<{ question: QuestionDetail }>(`/questions/${id}`)
      .then((res) => {
        if (!alive) return;
        setQuestion(res.question);
        setLoading(false);
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof ApiClientError ? err.message : "Could not load this question.");
        setLoading(false);
      });
    apiFetch<QuestionsListResponse>("/questions?limit=30")
      .then((res) => {
        if (alive) setRelated(res.questions);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [id, retryTick]);

  const canManage = !!question && !!user && (question.isOwner || user.role === "admin");
  const relatedQuestions = related.filter((q) => q.id !== id).slice(0, 4);

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!question) return;
    setReplyError(null);
    const body = replyBody.trim();
    if (body.length < 2) {
      setReplyError("Write a little more before posting your reply.");
      return;
    }
    setReplying(true);
    try {
      const res = await apiFetch<{ question: QuestionDetail }>(`/questions/${question.id}/replies`, {
        method: "POST",
        body: { body, alias: replyAlias.trim() || undefined },
      });
      setQuestion(res.question);
      setReplyBody("");
      setReplyAlias("");
      toast.success("Reply posted — thank you for helping out.");
    } catch (err) {
      setReplyError(err instanceof ApiClientError ? err.message : "Could not post your reply. Please try again.");
    } finally {
      setReplying(false);
    }
  }

  function openEdit() {
    if (!question) return;
    setEditTitle(question.title);
    setEditBody(question.body);
    setEditError(null);
    setEditOpen(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!question) return;
    setEditError(null);
    if (editTitle.trim().length < 5) {
      setEditError("Title must be at least 5 characters.");
      return;
    }
    if (editBody.trim().length < 10) {
      setEditError("Details must be at least 10 characters.");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await apiFetch<{ question: QuestionDetail }>(`/questions/${question.id}`, {
        method: "PATCH",
        body: { title: editTitle.trim(), body: editBody.trim() },
      });
      setQuestion(res.question);
      setEditOpen(false);
      toast.success("Question updated — its AI answer was refreshed too.");
    } catch (err) {
      setEditError(err instanceof ApiClientError ? err.message : "Could not update your question. Please try again.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function confirmDelete() {
    if (!question) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiFetch(`/questions/${question.id}`, { method: "DELETE" });
      toast.success("Question deleted.");
      router.push("/dashboard/community");
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : "Could not delete this question. Please try again.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-40" />
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <Skeleton className="h-52 w-full rounded-3xl" />
            <Skeleton className="h-64 w-full rounded-3xl" />
            <Skeleton className="h-44 w-full rounded-3xl" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-56 w-full rounded-3xl" />
            <Skeleton className="h-40 w-full rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !question) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-white p-8 text-center shadow-soft">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fbe5e2] text-[#a1362f]">
          <Info className="size-6" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold text-ink">We couldn&apos;t open that question</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{error ?? "It may have been removed."}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" onClick={() => setRetryTick((t) => t + 1)}>
            Try again
          </Button>
          <Button asChild>
            <Link href="/dashboard/community">Back to community</Link>
          </Button>
        </div>
      </div>
    );
  }

  const aiParagraphs = question.aiAnswer
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5">
      <Link
        href="/dashboard/community"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-4" /> Back to community
      </Link>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          {/* Question */}
          <Card className="overflow-hidden bg-white">
            <div className="bg-hero-glow border-b border-border/70 px-6 pb-6 pt-6 sm:px-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-[14px] font-bold", tintFor(question.alias))}>
                    {question.alias.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">{question.alias}</p>
                    <p className="text-[11.5px] text-muted-foreground">
                      Asked {timeAgo(question.createdAt)} · {formatDate(question.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {question.isOwner && <Badge variant="pine">Your question</Badge>}
                  <Badge variant="outline" className="bg-white/70">
                    <MessageCircle className="size-3" /> {question.replies.length} {question.replies.length === 1 ? "reply" : "replies"}
                  </Badge>
                </div>
              </div>
              <h2 className="mt-5 font-display text-[27px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
                {question.title}
              </h2>
              <div className="mt-4 space-y-3">
                {question.body
                  .split(/\n+/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((para, i) => (
                    <p key={i} className="text-[14.5px] leading-relaxed text-ink/80">
                      {para}
                    </p>
                  ))}
              </div>
              {canManage && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="h-9 bg-white/80" onClick={openEdit}>
                    <Pencil className="size-3.5" /> Edit question
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 border-[#f3c9c4] bg-white/80 text-destructive hover:bg-[#fdf0ee] hover:text-destructive"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                  >
                    <Trash2 className="size-3.5" /> Delete
                  </Button>
                </div>
              )}
            </div>

            {/* AI answer */}
            <CardContent className="space-y-4 p-6 sm:p-8">
              <div className="rounded-3xl border border-[#cfe3da] bg-pine-soft/60 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-9 place-items-center rounded-2xl bg-primary text-primary-foreground">
                      <Bot className="size-4.5" />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-bold text-primary">Derma AI answer</p>
                      <p className="text-[11px] text-primary/65">Grounded in general skincare guidance · posted instantly</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-primary/20 bg-white/70 text-primary">
                    <Sparkles className="size-3 text-accent" /> {aiSourceLabel(question.aiSource)}
                  </Badge>
                </div>
                <div className="mt-4 space-y-2.5">
                  {aiParagraphs.map((para, i) => (
                    <p key={i} className="text-[14px] leading-relaxed text-ink/85">
                      {para}
                    </p>
                  ))}
                </div>
                <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-primary/75">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  AI answers can be incomplete or wrong for your specific skin. They are education, not a diagnosis — see a dermatologist for persistent or severe concerns.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Replies */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-honey-soft text-[#8a6216]">
                  <MessagesSquare className="size-3.5" />
                </span>
                Community replies ({question.replies.length})
              </CardTitle>
              <CardDescription>Lived experience from other people on their own skin journeys.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {question.replies.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-cream/60 px-5 py-8 text-center">
                  <p className="text-[13.5px] font-medium text-ink/75">No replies yet — be the first to help.</p>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">Share what worked for you (or simply what you&apos;d try next).</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {question.replies.map((reply) => (
                    <div key={reply.id} className="rounded-2xl border border-border/80 bg-cream/50 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[11.5px] font-bold", tintFor(reply.alias + "r"))}>
                            {reply.alias.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-[13px] font-semibold text-ink">{reply.alias}</span>
                        </div>
                        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="size-3" /> {timeAgo(reply.createdAt)}
                        </span>
                      </div>
                      <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-ink/80">{reply.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Reply form */}
              <form onSubmit={submitReply} className="space-y-3 rounded-3xl border border-border/80 bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-full bg-pine-soft text-primary">
                    <UserRound className="size-4" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">Add your reply</p>
                    <p className="text-[11.5px] text-muted-foreground">You&apos;ll post under a generated anonymous alias.</p>
                  </div>
                </div>
                <Textarea
                  value={replyBody}
                  onChange={(e) => {
                    setReplyBody(e.target.value);
                    setReplyError(null);
                  }}
                  placeholder="What has worked for you? What would you try? Keep it kind and practical…"
                  rows={4}
                  maxLength={1500}
                  className="min-h-[104px]"
                  aria-label="Your reply"
                />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="w-full space-y-1 sm:max-w-[240px]">
                    <Label htmlFor="reply-alias" className="text-[12px]">
                      Display alias <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="reply-alias"
                      value={replyAlias}
                      onChange={(e) => setReplyAlias(e.target.value)}
                      placeholder="Auto-generated"
                      maxLength={40}
                      className="h-10 rounded-xl text-[13px]"
                    />
                  </div>
                  <Button type="submit" disabled={replying || replyBody.trim().length < 2} className="h-11 shrink-0 px-5">
                    {replying ? (
                      <>
                        <Sparkles className="size-4 animate-pulse" /> Posting…
                      </>
                    ) : (
                      <>
                        <Send className="size-4" /> Post reply
                      </>
                    )}
                  </Button>
                </div>
                {replyError && (
                  <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-2.5 text-[12.5px] font-medium text-[#a1362f]">
                    {replyError}
                  </p>
                )}
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Side column */}
        <aside className="space-y-5">
          <Card className="border-primary/15 bg-primary text-primary-foreground">
            <CardContent className="space-y-3 p-5">
              <span className="grid size-10 place-items-center rounded-2xl bg-white/12 text-honey">
                <ShieldCheck className="size-5" />
              </span>
              <h3 className="font-display text-[19px] font-semibold text-white">A safe space to ask</h3>
              <p className="text-[12.5px] leading-relaxed text-white/70">
                Every question gets an instant AI starting point, and community replies add real-world experience. Never share photos or personal details here.
              </p>
            </CardContent>
          </Card>

          {relatedQuestions.length > 0 && (
            <Card className="bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-[16px]">More from the community</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {relatedQuestions.map((q) => (
                  <Link
                    key={q.id}
                    href={`/dashboard/community/${q.id}`}
                    className="group block rounded-2xl border border-border/70 bg-cream/60 px-4 py-3 transition-colors hover:border-primary/25 hover:bg-pine-soft/50"
                  >
                    <p className="text-[13px] font-semibold leading-snug text-ink line-clamp-2">{q.title}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {q.repliesCount} {q.repliesCount === 1 ? "reply" : "replies"} · {timeAgo(q.createdAt)}
                    </p>
                  </Link>
                ))}
                <Button asChild variant="ghost" size="sm" className="mt-1 w-full">
                  <Link href="/dashboard/community">Browse all questions</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          <Card className="bg-hero-glow">
            <CardContent className="space-y-2.5 p-5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
                <TriangleAlert className="size-3.5" /> When to see a doctor
              </p>
              <p className="text-[12.5px] leading-relaxed text-ink/75">
                Severe, painful, oozing or spreading acne, sudden hair loss, or a changing mole deserves a dermatologist&apos;s visit — not just a forum reply.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={(v) => { if (!savingEdit) setEditOpen(v); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit your question</DialogTitle>
            <DialogDescription>
              Saving updates the question and regenerates its AI answer so both stay in sync.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={140}
              />
              <p className="text-right text-[10.5px] text-muted-foreground">{editTitle.length}/140</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-body">Details</Label>
              <Textarea
                id="edit-body"
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                rows={6}
                maxLength={3000}
                className="min-h-[150px]"
              />
              <p className="text-right text-[10.5px] text-muted-foreground">{editBody.length}/3000</p>
            </div>
            {editError && (
              <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
                {editError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" className="bg-white" disabled={savingEdit} onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? (
                  <>
                    <Sparkles className="size-4 animate-pulse" /> Refreshing answer…
                  </>
                ) : (
                  <>
                    <Check className="size-4" /> Save changes
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={deleteOpen} onOpenChange={(v) => { if (!deleting) setDeleteOpen(v); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this question?</DialogTitle>
            <DialogDescription>
              This removes the question, its AI answer and all {question.replies.length} {question.replies.length === 1 ? "reply" : "replies"}. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
              {deleteError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="bg-white" disabled={deleting} onClick={() => setDeleteOpen(false)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? "Deleting…" : "Yes, delete question"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
