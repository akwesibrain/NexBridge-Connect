import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/cn";

const WIDTH_CLASSES = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };

export default function Modal({ open, onClose, title, subtitle, children, footer, size = "md" }) {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event) => event.key === "Escape" && onClose?.();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-night/50 p-4 backdrop-blur-[2px] sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <div className={cn("nb-scroll nb-pop-in mt-12 w-full overflow-hidden rounded-2xl border border-line bg-white shadow-pop", WIDTH_CLASSES[size])} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
          <div>
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-navy-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-sm text-navy-500">{subtitle}</p>}
          </div>
          <button aria-label="Close" onClick={onClose} className="-mr-1.5 rounded-lg p-1.5 text-navy-500 transition hover:bg-navy-50 hover:text-navy-900"><X size={18} /></button>
        </div>
        <div className="px-6 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-surface-muted/60 px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}
