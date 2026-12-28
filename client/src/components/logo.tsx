import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/", compact = false }: { className?: string; href?: string; compact?: boolean }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="DermaSense AI home">
      <span className="relative grid size-9 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:-rotate-6">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
          <path
            d="M12 3.2c3.6 3.3 6.8 6.2 6.8 10.2A6.8 6.8 0 0 1 12 20.2a6.8 6.8 0 0 1-6.8-6.8c0-4 3.2-6.9 6.8-10.2Z"
            fill="currentColor"
            opacity="0.92"
          />
          <path d="M9.2 13.6c.5 2 2 3.2 4 3.4" stroke="#e07a5f" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="14.9" cy="10.6" r="1.5" fill="#e9b44c" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[19px] font-semibold tracking-tight text-ink">
            DermaSense <span className="text-accent">AI</span>
          </span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Skincare intelligence
          </span>
        </span>
      )}
    </Link>
  );
}
