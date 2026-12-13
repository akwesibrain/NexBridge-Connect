import { cn } from "../../lib/cn";

export function Card({ className, children, ...rest }) {
  return <div className={cn("nb-card", className)} {...rest}>{children}</div>;
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pb-3 pt-4", className)}>
      <div className="min-w-0">
        <h3 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-navy-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-navy-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={cn("nb-card-body px-5 pb-5 pt-1", className)}>{children}</div>;
}
