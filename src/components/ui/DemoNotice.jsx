import { Info } from "lucide-react";
import { cn } from "../../lib/cn";

// Quiet, one-line reminder that a screen shows illustrative data.
export default function DemoNotice({ children, className }) {
  return (
    <p className={cn("mb-6 flex items-start gap-2 text-[13px] leading-relaxed text-navy-500", className)}>
      <Info size={14} className="mt-[3px] shrink-0 text-navy-400" />
      <span>{children}</span>
    </p>
  );
}
