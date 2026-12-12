import { Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";

const VARIANT_CLASSES = {
  primary:
    "bg-brand-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.14),0_1px_2px_rgba(4,32,28,.25)] hover:bg-brand-700 active:bg-brand-800",
  secondary:
    "bg-navy-900 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_1px_2px_rgba(10,19,18,.3)] hover:bg-navy-800",
  gold:
    "bg-gold-400 text-navy-950 shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_1px_2px_rgba(80,50,0,.25)] hover:bg-gold-300",
  outline:
    "border border-line-strong bg-white text-navy-800 shadow-[0_1px_0_rgba(16,28,26,.04)] hover:border-navy-300 hover:bg-surface-muted",
  ghost: "text-navy-700 hover:bg-navy-50 hover:text-navy-900",
  danger: "bg-red-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.14)] hover:bg-red-700",
  subtle: "bg-brand-50 text-brand-700 hover:bg-brand-100",
  night: "border border-white/15 bg-white/5 text-white hover:bg-white/10",
};
const SIZE_CLASSES = { sm: "h-8 gap-1.5 px-3 text-[13px]", md: "h-10 gap-2 px-4 text-sm", lg: "h-12 gap-2 px-5 text-[15px]" };

export default function Button({ as: Component = "button", variant = "primary", size = "md", icon: Icon, iconRight: IconRight, loading = false, className, children, disabled, ...rest }) {
  const iconSize = size === "sm" ? 15 : size === "lg" ? 18 : 16;
  return (
    <Component
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg font-semibold tracking-[-0.005em] transition-[background,border,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-55",
        VARIANT_CLASSES[variant], SIZE_CLASSES[size], className
      )}
      disabled={Component === "button" ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 size={iconSize} className="animate-spin" /> : Icon ? <Icon size={iconSize} strokeWidth={2} /> : null}
      {children}
      {IconRight && !loading && <IconRight size={iconSize} strokeWidth={2} />}
    </Component>
  );
}
