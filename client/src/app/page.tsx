import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  FlaskConical,
  IndianRupee,
  Leaf,
  Mic,
  MessagesSquare,
  NotebookPen,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/logo";

const features = [
  {
    icon: Camera,
    title: "Face-zone scan",
    tag: "Face analysis",
    body: "A selfie is mapped into forehead, nose, cheeks and chin. Each zone gets oiliness, dryness and acne scores — plus hair & beard insights from the same frame.",
    accent: "bg-apricot-soft text-[#a6502f]",
  },
  {
    icon: ShieldAlert,
    title: "Routine conflict checker",
    tag: "25+ rules",
    body: "Add what you use — retinol, vitamin C, salicylic acid, benzoyl peroxide, copper peptides. Get warned before you layer a combination that irritates or deactivates.",
    accent: "bg-[#fbe5e2] text-[#a1362f]",
  },
  {
    icon: IndianRupee,
    title: "Budget picks for Indian skin",
    tag: "₹199 – ₹899",
    body: "Recommendations from a curated catalogue of 35+ Indian pharmacy and D2C products. Filter by skin type, concern and budget tier — with a reason for every pick.",
    accent: "bg-honey-soft text-[#8a6216]",
  },
  {
    icon: NotebookPen,
    title: "Acne & lifestyle diary",
    tag: "Pattern finder",
    body: "Log sleep, water, junk food, stress, periods and breakouts in 20 seconds. DermaSense correlates the numbers and shows what your skin is reacting to.",
    accent: "bg-pine-soft text-primary",
  },
  {
    icon: TrendingUp,
    title: "4-week progress predictor",
    tag: "Progress timeline",
    body: "See what week 1, 2, 3 and 4 of your routine should realistically feel like, with a before/after preview and a re-scan reminder.",
    accent: "bg-sage-soft text-[#2f6252]",
  },
  {
    icon: Stethoscope,
    title: "Mole tracker",
    tag: "With disclaimer",
    body: "Photograph a mole with a coin or ruler for scale. DermaSense compares size, border irregularity and asymmetry with the previous photo of the same spot.",
    accent: "bg-[#efe8f8] text-[#5d3c85]",
  },
  {
    icon: MessagesSquare,
    title: "Community Q&A",
    tag: "Anonymous + AI",
    body: "Ask anything under a generated alias. An AI answer grounded in dermatology basics appears instantly, then the community adds their lived experience.",
    accent: "bg-apricot-soft text-[#a6502f]",
  },
  {
    icon: Mic,
    title: "ગુજરાતી voice assistant",
    tag: "Speak naturally",
    body: "Ask about pimples, dryness or dark spots in Gujarati. The assistant replies in Gujarati script and reads it aloud — perfect for parents and grandparents.",
    accent: "bg-honey-soft text-[#8a6216]",
  },
];

const steps = [
  {
    n: "01",
    title: "Take a well-lit selfie",
    body: "No makeup, hair tied back, natural light facing you. On-device face landmarks sample your cheek tone and mark the four zones.",
  },
  {
    n: "02",
    title: "Get your zone report",
    body: "See scores for oiliness, dryness and congestion per zone, your undertone and shade family, and a simple AM/PM plan built around your skin type.",
  },
  {
    n: "03",
    title: "Check, shop, log, repeat",
    body: "Conflict-check your shelf, shortlist budget picks, log daily habits and re-scan every 2–3 weeks to watch your score move.",
  },
];

const marquee = [
  "Oily & acne-prone",
  "Combination T-zone",
  "Dry & flaky",
  "Sensitive barrier",
  "Post-acne marks",
  "Salicylic acid",
  "Retinol beginners",
  "Under ₹300",
  "Under ₹500",
  "Under ₹1000",
  "Mumbai humidity",
  "Delhi pollution",
  "Ahmedabad summer",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <SiteHeader />

      {/* Hero */}
      <section className="bg-hero-glow relative">
        <div className="bg-dot-grid absolute inset-x-0 top-0 h-[420px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pb-20 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-20">
          <div className="animate-fade-up">
            <Badge variant="outline" className="mb-6 gap-1.5 border-primary/15 bg-white/70 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] text-primary">
              <Sparkles className="size-3.5 text-accent" /> Built for Indian skin & climate
            </Badge>
            <h1 className="font-display text-[44px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-6xl lg:text-[68px]">
              Your skin,
              <br />
              <span className="relative inline-block text-primary">
                finally understood.
                <svg
                  viewBox="0 0 360 18"
                  className="absolute -bottom-2 left-0 h-3 w-full text-accent/70"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M4 12 C70 4 140 16 200 8 C260 0 320 12 356 6" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-[17px] leading-relaxed text-ink/70">
              DermaSense AI reads your selfie zone by zone, checks your shelf for ingredient clashes, finds products that fit your budget, and turns your daily habits into a skin plan that actually makes sense.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="h-13 px-8 text-[15px]">
                <Link href="/register">
                  Scan my skin — it&apos;s free <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-13 px-7 text-[15px]">
                <Link href="/login">Try the demo account</Link>
              </Button>
            </div>
            <dl className="mt-11 grid max-w-lg grid-cols-3 gap-6">
              {[
                { k: "4 zones", v: "forehead · nose · cheeks · chin" },
                { k: "25+ rules", v: "ingredient conflicts checked" },
                { k: "35+ picks", v: "Indian products under ₹1000" },
              ].map((item) => (
                <div key={item.k}>
                  <dt className="font-display text-2xl font-semibold text-ink">{item.k}</dt>
                  <dd className="mt-1 text-xs leading-snug text-muted-foreground">{item.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Hero report mock */}
          <div className="animate-fade-up relative mx-auto w-full max-w-[460px] [animation-delay:120ms]">
            <div className="absolute -left-6 -top-8 hidden rotate-[-6deg] items-center gap-2 rounded-2xl border border-[#f1c9c3] bg-[#fff6f4] px-3.5 py-2.5 text-xs font-semibold text-[#a1362f] shadow-soft sm:flex">
              <ShieldAlert className="size-4" />
              Vitamin C × Retinol — use AM / PM
            </div>
            <div className="absolute -bottom-7 -right-3 z-10 hidden rotate-[4deg] items-center gap-2.5 rounded-2xl border border-border bg-white px-4 py-3 shadow-lift sm:flex">
              <span className="grid size-9 place-items-center rounded-full bg-pine-soft text-primary">
                <Mic className="size-4" />
              </span>
              <span className="text-xs leading-tight text-ink">
                <span className="block font-semibold">ગુજરાતી સહાયક</span>
                <span className="text-muted-foreground">“મને ખીલ થાય છે…”</span>
              </span>
            </div>

            <div className="relative rounded-[34px] border border-white/70 bg-white/80 p-3 shadow-lift backdrop-blur-xl">
              <div className="rounded-[26px] border border-border/70 bg-cream p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Today&apos;s skin report</p>
                    <h3 className="mt-1 font-display text-[22px] font-semibold text-ink">Combination skin, T-zone leaning oily</h3>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-5 rounded-3xl border border-border/70 bg-white p-4">
                  <div className="relative grid size-[92px] shrink-0 place-items-center">
                    <svg viewBox="0 0 100 100" className="size-full -rotate-90">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="#efe9df" strokeWidth="9" />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#0f3f33"
                        strokeWidth="9"
                        strokeLinecap="round"
                        strokeDasharray="263.9"
                        strokeDashoffset="66"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <span className="font-display text-[26px] font-semibold leading-none text-ink">75</span>
                      <span className="block text-[10px] font-medium text-muted-foreground">/ 100</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <Badge variant="sage" className="mb-2">
                      <Leaf className="size-3" /> 2-week outlook
                    </Badge>
                    <p className="text-[13px] leading-relaxed text-ink/75">
                      Nose &amp; chin show mild congestion. Cheeks are balanced. A salicylic cleanser at night and gel moisturiser should calm things in 3–4 weeks.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-2.5">
                  {[
                    { zone: "Forehead", metric: "Oiliness", value: 58, color: "bg-honey" },
                    { zone: "Nose", metric: "Oiliness", value: 72, color: "bg-accent" },
                    { zone: "Cheeks", metric: "Dryness", value: 26, color: "bg-sage" },
                    { zone: "Chin", metric: "Acne score", value: 46, color: "bg-accent" },
                  ].map((row) => (
                    <div key={row.zone} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-white px-4 py-2.5">
                      <span className="w-16 shrink-0 text-[12px] font-semibold text-ink">{row.zone}</span>
                      <span className="w-20 shrink-0 text-[11px] text-muted-foreground">{row.metric}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                        <div className={`h-full rounded-full ${row.color}`} style={{ width: `${row.value}%` }} />
                      </div>
                      <span className="w-7 text-right text-[12px] font-semibold tabular-nums text-ink/80">{row.value}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between rounded-2xl bg-pine-soft px-4 py-3">
                  <div>
                    <p className="text-[12px] font-semibold text-primary">Cheek tone · #C68B6B</p>
                    <p className="text-[11px] text-primary/70">Medium depth · warm undertone · natural beige</p>
                  </div>
                  <span className="flex gap-1">
                    {["#f2d3bc", "#dfb08c", "#c68b6b", "#a56d4f", "#7a4c33"].map((c) => (
                      <span key={c} className="size-4 rounded-full border border-white shadow-sm" style={{ background: c }} />
                    ))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee strip */}
      <section className="border-y border-border/70 bg-white/55">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-2.5 gap-y-2 px-5 py-5">
          {marquee.map((item, i) => (
            <span key={item} className="flex items-center gap-2.5 text-[12px] font-medium text-ink/55">
              {i > 0 && <span className="size-1 rounded-full bg-accent/60" />}
              {item}
            </span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-24 px-5 py-20 lg:py-28">
        <div className="mx-auto w-full max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-4 bg-white/70 uppercase tracking-[0.14em] text-primary">
              Everything in one place
            </Badge>
            <h2 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-[44px]">
              A full skincare brain, <span className="text-accent">not just another scan.</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Eight connected tools that follow you from “what is wrong with my skin?” to “this is finally working.”
            </p>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="card-hover group flex flex-col rounded-3xl border border-border/80 bg-white p-6"
              >
                <div className="flex items-start justify-between">
                  <span className={`grid size-11 place-items-center rounded-2xl ${feature.accent}`}>
                    <feature.icon className="size-5" />
                  </span>
                  <span className="rounded-full bg-secondary/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {feature.tag}
                  </span>
                </div>
                <h3 className="mt-5 text-[17px] font-semibold tracking-tight text-ink">{feature.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-24 px-5 pb-20 lg:pb-28">
        <div className="mx-auto w-full max-w-6xl overflow-hidden rounded-[36px] border border-border bg-primary text-primary-foreground shadow-lift">
          <div className="grid gap-0 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="bg-hero-glow relative hidden p-10 lg:block">
              <div className="bg-dot-grid absolute inset-0 opacity-20" />
              <div className="relative flex h-full flex-col justify-between">
                <div>
                  <Badge className="bg-white/10 text-white/90 hover:bg-white/10">3 simple steps</Badge>
                  <h2 className="mt-5 font-display text-[40px] font-semibold leading-[1.08] text-white">
                    From selfie to a plan in under two minutes.
                  </h2>
                  <p className="mt-4 max-w-sm text-[14.5px] leading-relaxed text-white/70">
                    No jargon, no 12-step routine. Just clear observations and small, affordable actions.
                  </p>
                </div>
                <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="size-4 text-honey" /> Works even offline from AI
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/65">
                    Image pixel analysis and a rule engine keep every feature working; AI adds richer clinical-style language when available.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3 p-6 sm:p-10">
              {steps.map((step) => (
                <div key={step.n} className="flex gap-5 rounded-3xl bg-white/[0.07] p-6 transition-colors hover:bg-white/[0.11]">
                  <span className="font-display text-3xl font-semibold text-honey">{step.n}</span>
                  <div>
                    <h3 className="text-[17px] font-semibold text-white">{step.title}</h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/70">{step.body}</p>
                  </div>
                </div>
              ))}
              <div className="mt-2 flex flex-col items-start gap-3 px-3 sm:flex-row sm:items-center">
                <Button asChild variant="accent" className="h-12 px-7">
                  <Link href="/register">
                    Create my free account <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <span className="text-xs text-white/55">Demo: demo@dermasense.in · Demo@1234</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gujarati assistant band */}
      <section id="assistant" className="scroll-mt-24 px-5 pb-20 lg:pb-28">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 rounded-[36px] border border-border bg-white px-6 py-12 sm:px-12 lg:grid-cols-2 lg:py-16">
          <div>
            <Badge variant="honey" className="mb-4 uppercase tracking-[0.14em]">
              <Mic className="size-3" /> Gujarati voice assistant
            </Badge>
            <h2 className="font-display text-4xl font-semibold leading-tight tracking-tight text-ink">
              બોલો, અમે સમજીશું.
              <span className="mt-2 block text-[22px] font-medium text-muted-foreground">Talk to your skincare in Gujarati.</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-ink/70">
              Press the mic and ask naturally — &quot;મને ખીલ થાય છે, શું કરવું?&quot; or &quot;ચહેરા પર સૂકાપણું છે&quot;. DermaSense understands the topic, replies in Gujarati script and reads the answer back aloud. You can also type if your device has no Gujarati speech recognition.
            </p>
            <ul className="mt-6 space-y-2.5">
              {[
                "Speaks & listens in ગુજરાતી (gu-IN) using your browser",
                "Grounded in your skin type and city from your profile",
                "Gentle safety guidance — see a dermatologist for anything painful or spreading",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[14px] text-ink/75">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-pine-soft text-primary">
                    <Check className="size-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="rounded-[32px] border border-border bg-cream p-5 shadow-soft">
              <div className="flex items-center justify-between px-1 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-primary text-white">
                    <Mic className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">દર્મા સાથી</p>
                    <p className="text-[11px] text-muted-foreground">Gujarati skin assistant</p>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-primary">
                  <span className="size-1.5 animate-pulse rounded-full bg-accent" /> LIVE
                </span>
              </div>
              <div className="space-y-3 rounded-3xl bg-white p-4">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[13.5px] text-primary-foreground">
                  મને ખીલ થાય છે, શું કરવું?
                </div>
                <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-pine-soft px-4 py-3 text-[13.5px] leading-relaxed text-primary">
                  ખીલ માટે દિવસમાં બે વાર સૌમ્ય ક્લેન્ઝરથી મોઢું ધોઓ, નોન-કોમેડોજેનિક મોઇશ્ચરાઇઝર વાપરો અને રોજ સનસ્ક્રીન લગાવો. સેલિસિલિક એસિડ (૨%) રાત્રે થોડા દિવસથી શરૂ કરી શકાય. ખીલ દબાવશો નહીં.
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-full border border-border bg-white px-3 py-2">
                <span className="grid size-10 place-items-center rounded-full bg-apricot text-white animate-pulse-ring">
                  <Mic className="size-4" />
                </span>
                <span className="text-[13px] text-muted-foreground">Tap to speak in Gujarati…</span>
                <span className="ml-auto flex h-5 items-end gap-0.5">
                  {[6, 12, 8, 15, 10, 5].map((h, i) => (
                    <span key={i} className="w-0.5 rounded-full bg-accent/70" style={{ height: `${h}px` }} />
                  ))}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Safety */}
      <section id="safety" className="scroll-mt-24 px-5 pb-20 lg:pb-28">
        <div className="mx-auto grid w-full max-w-6xl gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-border bg-white p-7">
            <span className="grid size-11 place-items-center rounded-2xl bg-pine-soft text-primary">
              <ShieldCheck className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-ink">Wellness guidance, not a diagnosis</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
              DermaSense gives educational estimates. Persistent, painful, bleeding or rapidly changing skin concerns need a qualified dermatologist.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-white p-7">
            <span className="grid size-11 place-items-center rounded-2xl bg-apricot-soft text-[#a6502f]">
              <FlaskConical className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-ink">Routine rules built from actives</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
              Conflict checks cover retinol, adapalene, AHA/BHA, benzoyl peroxide, vitamin C, copper peptides, niacinamide, azelaic acid, scrubs, clay masks and more.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-white p-7">
            <span className="grid size-11 place-items-center rounded-2xl bg-honey-soft text-[#8a6216]">
              <Activity className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-ink">Mole photos stay private</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
              Every photo is tied to your account only. Mole logs carry a clear &quot;not a medical diagnosis&quot; disclaimer and compare only against your own earlier photos.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-20">
        <div className="bg-hero-glow mx-auto w-full max-w-6xl rounded-[36px] border border-border px-6 py-14 text-center sm:px-12">
          <span className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lift">
            <Sparkles className="size-6" />
          </span>
          <h2 className="mx-auto max-w-2xl font-display text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-[46px]">
            Your best skin starts with one honest look.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-ink/70">
            Create a free account, take a scan, and get a routine that respects your skin and your wallet.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-13 px-8">
              <Link href="/register">
                Start my first scan <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-13 bg-white/70 px-8">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-border/70 bg-white/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
              An AI skincare companion built for Indian skin, climate and budgets. Educational use only; not a substitute for professional medical advice.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-[13px] sm:grid-cols-3">
            <a href="#features" className="text-ink/65 hover:text-primary">Features</a>
            <a href="#how-it-works" className="text-ink/65 hover:text-primary">How it works</a>
            <a href="#assistant" className="text-ink/65 hover:text-primary">Gujarati assistant</a>
            <a href="#safety" className="text-ink/65 hover:text-primary">Safety</a>
            <Link href="/login" className="text-ink/65 hover:text-primary">Sign in</Link>
            <Link href="/register" className="text-ink/65 hover:text-primary">Create account</Link>
          </div>
        </div>
        <div className="border-t border-border/60">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-5 py-5 text-[12px] text-muted-foreground sm:flex-row">
            <p>© {new Date().getFullYear()} DermaSense AI. Made with care for Indian skin.</p>
            <p className="flex items-center gap-1.5">
              Not a medical diagnosis <ArrowUpRight className="size-3.5" />
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
