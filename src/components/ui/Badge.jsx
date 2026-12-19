import { cn } from "../../lib/cn";

const TONE_CLASSES = {
  gray: { pill: "bg-navy-50 text-navy-700 ring-navy-200/70", dot: "bg-navy-400" },
  blue: { pill: "bg-brand-50 text-brand-700 ring-brand-200/70", dot: "bg-brand-500" },
  brand: { pill: "bg-brand-50 text-brand-700 ring-brand-200/70", dot: "bg-brand-500" },
  green: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-200/70", dot: "bg-emerald-500" },
  amber: { pill: "bg-amber-50 text-amber-800 ring-amber-200/70", dot: "bg-amber-500" },
  red: { pill: "bg-red-50 text-red-700 ring-red-200/70", dot: "bg-red-500" },
  navy: { pill: "bg-white text-navy-700 ring-line-strong", dot: null },
  gold: { pill: "bg-gold-50 text-gold-700 ring-gold-200/80", dot: "bg-gold-400" },
};

export const statusTone = {
  delivered: "green", approved: "green", active: "green", completed: "green", success: "green", paid: "green",
  pending: "amber", scheduled: "amber", processing: "amber", queued: "amber", sending: "amber", draft: "gray",
  failed: "red", rejected: "red", cancelled: "red", revoked: "red", suspended: "red",
  waiting: "amber", received: "green", refunded: "navy", partial: "amber", "in progress": "blue", canceled: "red",

};

const capitalizeStatusWord = (badgeText) =>
  typeof badgeText === "string" && badgeText === badgeText.toLowerCase()
    ? badgeText.charAt(0).toUpperCase() + badgeText.slice(1)
    : badgeText;

export default function Badge({ tone, status, children, className, dot = true }) {
  const resolvedTone = tone || statusTone[String(status || children).toLowerCase()] || "gray";
  const toneClasses = TONE_CLASSES[resolvedTone] || TONE_CLASSES.gray;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", toneClasses.pill, className)}>
      {dot && toneClasses.dot && <span className={cn("h-1.5 w-1.5 rounded-full", toneClasses.dot)} aria-hidden="true" />}
      {capitalizeStatusWord(children || status)}
    </span>
  );
}
