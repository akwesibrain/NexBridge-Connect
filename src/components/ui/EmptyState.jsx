import { cn } from "../../lib/cn";

export default function EmptyState({ icon: Icon, title, message, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-white px-6 py-14 text-center", className)}>
      {Icon && (
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl border border-line bg-surface-muted text-navy-500">
          <Icon size={20} strokeWidth={1.8} />
        </span>
      )}
      <h3 className="font-sans text-[15px] font-semibold text-navy-900">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-navy-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
