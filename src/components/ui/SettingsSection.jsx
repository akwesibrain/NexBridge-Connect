import { cn } from "../../lib/cn";

// Two-column settings row: what the section is about on the left, the controls on the right.
// Pass `flush` when the content is a full-width list that manages its own padding.
export default function SettingsSection({ title, description, children, footer, flush = false, className }) {
  return (
    <section className={cn("grid gap-5 border-t border-line py-8 first:border-t-0 first:pt-0 lg:grid-cols-[280px_1fr] lg:gap-12", className)}>
      <div>
        <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-navy-900">{title}</h2>
        {description && <p className="mt-1.5 text-[13.5px] leading-relaxed text-navy-500">{description}</p>}
      </div>
      <div className="nb-card overflow-hidden">
        <div className={flush ? undefined : "p-6"}>{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-muted/60 px-6 py-3.5">{footer}</div>}
      </div>
    </section>
  );
}
