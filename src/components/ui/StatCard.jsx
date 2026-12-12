import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "../../lib/cn";
import { Card } from "./Card";

const ICON_TONE_CLASSES = {
  brand: "text-brand-600", green: "text-emerald-600", amber: "text-amber-600", red: "text-red-600", navy: "text-navy-700",
};

export default function StatCard({ label, value, icon: Icon, trend, tone = "brand", hint }) {
  const isTrendingUp = (trend ?? 0) >= 0;
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-[13px] font-medium text-navy-600">
        {Icon && <Icon size={15} strokeWidth={2} className={ICON_TONE_CLASSES[tone]} />}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-3 font-display text-[28px] font-semibold leading-none tracking-display text-navy-900 tabular">{value}</div>
      <div className="mt-2.5 flex items-center gap-1.5 text-xs">
        {trend != null && (
          <span className={cn("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
            isTrendingUp ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
            {isTrendingUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(trend)}%
          </span>
        )}
        {hint && <span className="text-navy-500">{hint}</span>}
      </div>
    </Card>
  );
}
