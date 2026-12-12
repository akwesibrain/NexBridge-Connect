import { cn } from "../lib/cn";

// Signal mark: one gold source node routing to three network endpoints.
export function BrandMark({ className, size = 32 }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="currentColor" />
      <path d="M14 24 C24 24 26 13 36 13 M14 24 H36 M14 24 C24 24 26 35 36 35"
        fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="36" cy="13" r="2.6" fill="#fff" />
      <circle cx="36" cy="24" r="2.6" fill="#fff" />
      <circle cx="36" cy="35" r="2.6" fill="#fff" />
      <circle cx="14" cy="24" r="4.6" fill="#e9a52c" />
    </svg>
  );
}

export function Logo({ className, markClass = "text-brand-600", compact = false, invert = false, tagline = false }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <BrandMark className={markClass} size={compact ? 28 : 32} />
      {!compact && (
        <span className="font-display leading-none">
          <span className={cn("block text-[17px] font-semibold tracking-[-0.025em]", invert ? "text-white" : "text-navy-900")}>
            Nexbridge<span className={cn("font-normal", invert ? "text-white/60" : "text-navy-500")}> Connect</span>
          </span>
          {tagline && (
            <span className={cn("mt-1 block font-sans text-[11px] font-medium", invert ? "text-white/50" : "text-navy-500")}>
              by Nexbridge Technology
            </span>
          )}
        </span>
      )}
    </span>
  );
}
