import { cn } from "../../lib/cn";

// Segmented control: reads as a set of views of one thing, not page navigation.
export default function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cn("nb-scroll flex overflow-x-auto", className)}>
      <div role="tablist" className="inline-flex gap-0.5 rounded-xl bg-navy-100/70 p-1">
        {tabs.map((tab) => {
          const tabId = tab.id ?? tab;
          const tabLabel = tab.label ?? tab;
          const isActive = value === tabId;
          return (
            <button key={tabId} role="tab" aria-selected={isActive} onClick={() => onChange(tabId)}
              className={cn("whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition",
                isActive ? "bg-white text-navy-900 shadow-[0_1px_2px_rgba(16,28,26,.08),0_0_0_1px_rgba(16,28,26,.04)]" : "text-navy-600 hover:text-navy-900")}>
              {tabLabel}
              {tab.count != null && (
                <span className={cn("ml-1.5 rounded-md px-1.5 py-px text-[11px] tabular", isActive ? "bg-navy-100 text-navy-700" : "bg-navy-200/60 text-navy-600")}>{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
