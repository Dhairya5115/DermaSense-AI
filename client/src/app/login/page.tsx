"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/lib/api";

const DEMO = { email: "demo@dermasense.in", password: "Demo@1234" };
const ADMIN = { email: "admin@dermasense.in", password: "Admin@1234" };

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${loggedIn.name.split(" ")[0]}!`);
      router.push("/dashboard");
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : "Could not sign in. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function quickFill(creds: { email: string; password: string }) {
    setEmail(creds.email);
    setPassword(creds.password);
    setError(null);
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to see your latest scans, routine checks and skin diary."
      footer={
        <>
          New to DermaSense?{" "}
          <Link href="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
            Create a free account
          </Link>
        </>
      }
    >
      <div className="mb-6 rounded-3xl border border-border bg-white/70 p-4">
        <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <Sparkles className="size-3.5 text-accent" /> Try instantly with a demo account
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => quickFill(DEMO)}
            className="group cursor-pointer rounded-2xl border border-border bg-white px-3.5 py-3 text-left transition-all hover:border-primary/40 hover:shadow-soft"
          >
            <span className="block text-[13px] font-semibold text-ink">Demo user</span>
            <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">demo@dermasense.in</span>
            <span className="mt-1.5 block text-[10.5px] font-medium text-primary opacity-80 group-hover:opacity-100">
              21 days of diary + scans →
            </span>
          </button>
          <button
            type="button"
            onClick={() => quickFill(ADMIN)}
            className="group cursor-pointer rounded-2xl border border-border bg-white px-3.5 py-3 text-left transition-all hover:border-primary/40 hover:shadow-soft"
          >
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
              <ShieldCheck className="size-3.5 text-accent" /> Admin
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">admin@dermasense.in</span>
            <span className="mt-1.5 block text-[10.5px] font-medium text-primary opacity-80 group-hover:opacity-100">
              Analytics dashboard →
            </span>
          </button>
        </div>
        <p className="mt-2.5 text-[11px] text-muted-foreground">Click a card to fill the form, then press Sign in.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="pl-10"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <span className="text-[12px] text-muted-foreground">Demo password: Demo@1234</span>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Your password"
              className="px-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-2xl border border-[#f3c9c4] bg-[#fdf0ee] px-4 py-3 text-[13px] font-medium text-[#a1362f]">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="h-12 w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Sign in <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
