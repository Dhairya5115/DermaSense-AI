"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, User as UserIcon, MapPin } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ApiClientError } from "@/lib/api";
import type { SkinType } from "@/lib/types";

const CITIES = [
  "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Mumbai", "Pune", "Delhi", "Bengaluru", "Hyderabad", "Chennai",
  "Kolkata", "Jaipur", "Indore", "Lucknow", "Chandigarh", "Other",
];

const SKIN_TYPES: Array<{ value: SkinType; label: string; hint: string }> = [
  { value: "oily", label: "Oily", hint: "Shiny by midday, visible pores" },
  { value: "dry", label: "Dry", hint: "Tight, flaky or rough patches" },
  { value: "combination", label: "Combination", hint: "Oily T-zone, normal cheeks" },
  { value: "normal", label: "Normal", hint: "Balanced, rarely reactive" },
  { value: "sensitive", label: "Sensitive", hint: "Stings, redness or easily irritated" },
];

export function RegisterForm() {
  const { user, loading, register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    city: "",
    age: "",
    skinType: "" as SkinType | "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setFieldErrors((fe) => {
      if (!fe[key]) return fe;
      const next = { ...fe };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const errors: Record<string, string> = {};
    if (form.name.trim().length < 2) errors.name = "Please enter your name (2+ characters).";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "Enter a valid email address.";
    if (form.password.length < 8) errors.password = "Use at least 8 characters.";
    const ageNum = form.age === "" ? undefined : Number(form.age);
    if (ageNum !== undefined && (!Number.isInteger(ageNum) || ageNum < 13 || ageNum > 100)) {
      errors.age = "Age must be between 13 and 100.";
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        city: form.city,
        age: ageNum,
        skinType: form.skinType || undefined,
      });
      toast.success(`Welcome to DermaSense, ${created.name.split(" ")[0]}!`);
      router.push("/dashboard");
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : "Could not create your account. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Two minutes to set up. A clearer skincare routine from today."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="name">Full name</Label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="name"
                placeholder="e.g. Ananya Patel"
                className="pl-10"
                autoComplete="name"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
              />
            </div>
            {fieldErrors.name && <p className="text-[12px] font-medium text-destructive">{fieldErrors.name}</p>}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="reg-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reg-email"
                type="email"
                placeholder="you@example.com"
                className="pl-10"
                autoComplete="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </div>
            {fieldErrors.email && <p className="text-[12px] font-medium text-destructive">{fieldErrors.email}</p>}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="reg-password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                className="px-10"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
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
            {fieldErrors.password ? (
              <p className="text-[12px] font-medium text-destructive">{fieldErrors.password}</p>
            ) : (
              <p className="text-[11.5px] text-muted-foreground">Minimum 8 characters. Use a mix you don&apos;t reuse elsewhere.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city">City (for climate-aware tips)</Label>
            <Select value={form.city} onValueChange={(v) => update("city", v)}>
              <SelectTrigger id="city">
                <span className="flex items-center gap-2">
                  <MapPin className="size-4 text-muted-foreground" />
                  <SelectValue placeholder="Select city" />
                </span>
              </SelectTrigger>
              <SelectContent>
                {CITIES.map((city) => (
                  <SelectItem key={city} value={city}>
                    {city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="age">Age (optional)</Label>
            <Input
              id="age"
              type="number"
              min={13}
              max={100}
              placeholder="e.g. 24"
              value={form.age}
              onChange={(e) => update("age", e.target.value)}
            />
            {fieldErrors.age && <p className="text-[12px] font-medium text-destructive">{fieldErrors.age}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Skin type (you can refine this later)</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SKIN_TYPES.map((type) => {
              const active = form.skinType === type.value;
              return (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => update("skinType", active ? "" : type.value)}
                  className={`cursor-pointer rounded-2xl border px-3 py-2.5 text-left transition-all ${
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-white/80 text-ink hover:border-primary/40"
                  }`}
                >
                  <span className="block text-[13px] font-semibold">{type.label}</span>
                  <span className={`mt-0.5 block text-[10.5px] leading-snug ${active ? "text-white/70" : "text-muted-foreground"}`}>
                    {type.hint}
                  </span>
                </button>
              );
            })}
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
              <Loader2 className="size-4 animate-spin" /> Creating your account…
            </>
          ) : (
            <>
              Create free account <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
