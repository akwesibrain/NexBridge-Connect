import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "../../lib/cn";

const SELECT_CHEVRON_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2366716f' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4.5 6.5l3.5 3.5 3.5-3.5'/%3E%3C/svg%3E\")";

export function PasswordInput({ className, ...rest }) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  return (
    <div className="relative">
      <input type={isPasswordVisible ? "text" : "password"} className={cn("nb-input pr-10", className)} {...rest} />
      <button type="button" onClick={() => setIsPasswordVisible((visible) => !visible)}
        aria-label={isPasswordVisible ? "Hide password" : "Show password"} aria-pressed={isPasswordVisible}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-navy-500 transition hover:bg-navy-50 hover:text-navy-800">
        {isPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

export function Field({ label, hint, error, required, children, className }) {
  return (
    <div className={className}>
      {label && <label className="nb-label">{label}{required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}</label>}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
        : hint ? <p className="mt-1.5 text-xs text-navy-500">{hint}</p> : null}
    </div>
  );
}

export function Input({ className, ...rest }) {
  return <input className={cn("nb-input", className)} {...rest} />;
}

export function Textarea({ className, ...rest }) {
  return <textarea className={cn("nb-input resize-y", className)} {...rest} />;
}

export function Select({ className, children, ...rest }) {
  return (
    <select className={cn("nb-input appearance-none bg-no-repeat pr-9", className)}
      style={{ backgroundImage: SELECT_CHEVRON_SVG, backgroundPosition: "right .65rem center" }} {...rest}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors",
        checked ? "bg-brand-600" : "bg-navy-200")}>
      <span className={cn("h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,28,26,.25)] transition-transform", checked && "translate-x-4")} />
      {label && <span className="sr-only">{label}</span>}
    </button>
  );
}
