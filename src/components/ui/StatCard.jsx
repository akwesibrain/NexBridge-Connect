import { createContext, useContext } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "../../lib/cn";
import { Card } from "./Card";

const ICON_TONE_CLASSES = {
  brand: "text-brand-600", green: "text-emerald-600", amber: "text-amber-600", red: "text-red-600", navy: "text-navy-500",
};

// Inside a StatGroup, each StatCard renders as one cell of a shared strip
// instead of a separate floating card.
const StatGroupContext = createContext(null);

const COLUMN_CLASSES = {
  2: "grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
};

export function StatGroup({ columns = 4, className, children }) {
  return (
    <StatGroupContext.Provider value={{ columns }}>
      <div className={cn("overflow-hidden rounded-2xl border border-line bg-line shadow-card", className)}>
        <div className={cn("grid gap-px", COLUMN_CLASSES[columns])}>{children}</div>
      </div>
    </StatGroupContext.Provider>
  );
}

function StatContent({ label, value, icon: Icon, trend, tone, hint, isStackedRow = false }) {
  const isTrendingUp = (trend ?? 0) >= 0;
  return (
    <>
      <div className={cn("flex min-w-0 items-center gap-2 text-[13px] font-medium text-navy-500", isStackedRow && "max-sm:flex-1")}>
        {Icon && <Icon size={15} strokeWidth={2} className={ICON_TONE_CLASSES[tone]} />}
        <span className="truncate">{label}</span>
      </div>
      <div className={cn("mt-2.5 truncate font-display text-[26px] font-semibold leading-none tracking-display text-navy-900 tabular first-letter:uppercase",
        isStackedRow && "max-sm:mt-0 max-sm:text-[20px]")}>{value}</div>
      {(trend != null || hint) && (
        <div className={cn("mt-2.5 flex items-center gap-1.5 text-xs", isStackedRow && "max-sm:mt-0")}>
          {trend != null && (
            <span className={cn("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
              isTrendingUp ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
              {isTrendingUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(trend)}%
            </span>
          )}
          {hint && <span className="text-navy-500">{hint}</span>}
        </div>
      )}
    </>
  );
}

export default function StatCard({ tone = "brand", ...statProps }) {
  const statGroup = useContext(StatGroupContext);
  if (statGroup) {
    const isStackedRow = statGroup.columns === 3;
    return (
      <div className={cn("min-w-0 bg-white px-5 py-4", isStackedRow && "max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:py-3.5")}>
        <StatContent tone={tone} isStackedRow={isStackedRow} {...statProps} />
      </div>
    );
  }
  return <Card className="p-5"><StatContent tone={tone} {...statProps} /></Card>;
}
