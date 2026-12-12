import { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { cn } from "../../lib/cn";

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

const TOAST_ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info };
const TOAST_ICON_TONES = { success: "text-emerald-400", error: "text-red-400", info: "text-gold-300" };
const TOAST_LIFETIME_MS = 3800;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismissToast = (toastId) => setToasts((current) => current.filter((toast) => toast.id !== toastId));
  const pushToast = useCallback((message, type = "success") => {
    const toastId = Math.random().toString(36).slice(2);
    setToasts((current) => [...current, { id: toastId, message, type }]);
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== toastId)), TOAST_LIFETIME_MS);
  }, []);
  const toastApi = {
    toast: pushToast,
    success: (message) => pushToast(message, "success"),
    error: (message) => pushToast(message, "error"),
    info: (message) => pushToast(message, "info"),
  };
  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      <div className="fixed bottom-5 right-5 z-[60] flex w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((toast) => {
          const ToastIcon = TOAST_ICONS[toast.type];
          return (
            <div key={toast.id} className="nb-pop-in flex items-start gap-3 rounded-xl bg-night p-3.5 text-white shadow-pop ring-1 ring-white/10">
              <ToastIcon size={18} className={cn("mt-px shrink-0", TOAST_ICON_TONES[toast.type])} />
              <p className="flex-1 text-sm leading-snug text-white/90">{toast.message}</p>
              <button aria-label="Dismiss" onClick={() => dismissToast(toast.id)} className="text-white/50 transition hover:text-white"><X size={15} /></button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
