import Link from "next/link";
import { ArrowLeft, Check, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";

const points = [
  "Zone-wise face scan with oiliness, dryness & acne scores",
  "Routine conflict checker across 25+ ingredient rules",
  "Budget product picks under ₹300, ₹500 and ₹1000",
  "4-week progress predictor, acne diary & mole tracker",
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.02fr_0.98fr]">
      {/* Left brand panel */}
      <aside className="bg-hero-glow relative hidden overflow-hidden p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="bg-dot-grid absolute inset-0 opacity-40" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-white/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3.5 text-accent" /> Skincare intelligence for India
          </span>
          <h2 className="mt-6 font-display text-[44px] font-semibold leading-[1.05] tracking-tight text-ink xl:text-[52px]">
            The clearest skin report you&apos;ve ever read.
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink/70">
            One account brings your scans, routine, products, daily habits and questions together — with a Gujarati voice assistant for the whole family.
          </p>
          <ul className="mt-8 space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-[14px] text-ink/80">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-3" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative rounded-3xl border border-white/70 bg-white/65 p-5 backdrop-blur">
          <p className="text-[13.5px] leading-relaxed text-ink/75">
            &ldquo;I finally know <em>why</em> my chin breaks out every month — my diary showed it lines up with my period and 5-hour sleep days. The routine checker also caught that my vitamin C and retinol were fighting.&rdquo;
          </p>
          <p className="mt-3 text-xs font-semibold text-ink/60">Priya, 24 · Ahmedabad · demo account</p>
        </div>
      </aside>

      {/* Right form panel */}
      <main className="flex flex-col px-5 py-8 sm:px-10 lg:px-14 lg:py-10">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-ink"
          >
            <ArrowLeft className="size-4" /> Back to home
          </Link>
          <div className="lg:hidden">
            <Logo compact />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">{title}</h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-7 text-center text-sm text-muted-foreground">{footer}</div>
        </div>

        <p className="mx-auto max-w-[440px] text-center text-[11.5px] leading-relaxed text-muted-foreground/80">
          By continuing you agree that DermaSense AI provides educational wellness guidance and is not a substitute for a dermatologist&apos;s diagnosis.
        </p>
      </main>
    </div>
  );
}
