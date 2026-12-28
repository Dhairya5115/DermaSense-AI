import { cn } from "@/lib/utils";

export function ScoreRing({
  value,
  size = 112,
  stroke = 10,
  label,
  className,
  trackClassName = "stroke-[#efe9df]",
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  className?: string;
  trackClassName?: string;
}) {
  const safe = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safe / 100);
  const color = safe >= 70 ? "#0f3f33" : safe >= 50 ? "#d99a2b" : "#d2644a";

  return (
    <div className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className={trackClassName} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("font-display font-semibold leading-none text-ink", size >= 100 ? "text-[28px]" : "text-lg")}>{Math.round(value)}</span>
        {label && <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>}
      </div>
    </div>
  );
}
