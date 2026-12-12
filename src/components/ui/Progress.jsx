import { cn } from "../../lib/cn";

const FILL_TONE_CLASSES = { brand: "bg-brand-500", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500", navy: "bg-navy-700", gold: "bg-gold-400" };

export default function Progress({ value = 0, tone = "brand", className }) {
  const clampedValue = Math.min(100, Math.max(0, value));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-navy-100", className)} role="progressbar" aria-valuenow={clampedValue} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all duration-500", FILL_TONE_CLASSES[tone])} style={{ width: `${clampedValue}%` }} />
    </div>
  );
}
