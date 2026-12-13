import { useMemo, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Loader2, ShieldCheck, ArrowLeft, User, Building2, Wrench, Ban,
  Megaphone, X, ArrowRight, LogOut,
} from "lucide-react";
import DashboardShell from "./DashboardShell";
import { CUSTOMER_NAV, PERSONAL_NAV } from "../app/nav";
import { useAuth } from "../lib/auth.jsx";
import { useSystemConfig } from "../lib/systemConfig.jsx";
import { cn } from "../lib/cn";

const PERSONAL_ONLY_PREFIXES = ["/app/growth", "/app/store", "/app/verify", "/app/rewards"];
const ORG_ONLY_PREFIXES = [
  "/app/messaging", "/app/campaigns", "/app/scheduled", "/app/templates",
  "/app/contacts", "/app/groups", "/app/import", "/app/export",
  "/app/reports", "/app/campaign-analytics",
  "/app/organization", "/app/team",
];

const ROUTE_TO_MODULE = [
  ["/app/store", "digital_store"],
  ["/app/growth/refills", "refills"],
  ["/app/growth", "smm_growth"],
  ["/app/verify/sms", "sms_numbers"],
  ["/app/verify/email", "email_codes"],
  ["/app/quick-sms", "quick_sms"],
  ["/app/bulk-sms", "bulk_sms"],
  ["/app/rewards", "rewards"],
];

function moduleForRoute(path) {
  for (const [prefix, mod] of ROUTE_TO_MODULE) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return mod;
  }
  return null;
}

export default function CustomerLayout() {
  const { user, loading, logout } = useAuth();
  const { config, impersonation, endImpersonation } = useSystemConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [adminPreviewType, setAdminPreviewType] = useState(() => {
    try { return sessionStorage.getItem("nxb.admin.preview_mode") === "organization" ? "organization" : "personal"; } catch { return "personal"; }
  });
  const [dismissedMsg, setDismissedMsg] = useState("");

  const isAdminPreview = user?.role === "admin" && (Boolean(impersonation) || (() => {
    try { return sessionStorage.getItem("nxb.admin.customer_view") === "1"; } catch { return false; }
  })());

  const isOrgMode = user?.role === "admin"
    ? (impersonation ? impersonation.accountType === "organization" : adminPreviewType === "organization")
    : user?.account_type === "organization";

  const modules = config.modules || {};

  const filteredNav = useMemo(() => {
    const base = isOrgMode ? CUSTOMER_NAV : PERSONAL_NAV;
    return base
      .map((grp) => ({
        ...grp,
        items: grp.items.filter((item) => {
          const mod = moduleForRoute(item.to);
          if (!mod) return true;
          return modules[mod] !== false;
        }),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [isOrgMode, modules]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 size={28} className="animate-spin text-brand-600" />
          <p className="text-sm font-medium text-navy-600">Loading workspace…</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  if (user.role === "admin" && !isAdminPreview) return <Navigate to="/admin" replace />;

  // Account Suspension Gate (never locks out admins)
  if (user.role !== "admin" && user.suspended) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-7 text-center shadow-pop">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600">
            <Ban size={24} />
          </span>
          <h1 className="mt-4 font-display text-xl font-bold text-navy-900">Account suspended</h1>
          <p className="mt-2 text-sm text-navy-600">
            {user.suspended_reason || "Your workspace access has been temporarily suspended by an administrator."}
          </p>
          <p className="mt-3 text-xs text-navy-500">
            Need help? Contact{" "}
            <a href={`mailto:${config.branding?.support_email || "support@nexbridge.tech"}`} className="font-semibold text-brand-700 underline">
              {config.branding?.support_email || "support@nexbridge.tech"}
            </a>
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-line bg-surface-muted px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-surface-sunken"
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </div>
    );
  }

  // Global Maintenance Mode Gate (Admins retain full access)
  if (user.role !== "admin" && config.maintenance?.enabled) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted p-6">
        <div className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-pop">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-600">
            <Wrench size={24} />
          </span>
          <h1 className="mt-4 font-display text-xl font-bold text-navy-900">
            {config.maintenance?.title || "Scheduled platform maintenance"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-navy-600">
            {config.maintenance?.message || "We are upgrading our infrastructure. Your wallet and pending orders are safe."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Check again
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-navy-700 hover:bg-surface-muted"
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Mandatory Phone OTP gate (controllable via Admin System Settings)
  if (user.role !== "admin" && config.auth?.require_phone_otp !== false && !user.phone_verified) {
    return <Navigate to="/verify-phone" replace />;
  }

  // Enforce strict route separation + Admin module kill-switches
  const path = location.pathname;
  if (isOrgMode && PERSONAL_ONLY_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return <Navigate to="/app" replace />;
  }
  if (!isOrgMode && ORG_ONLY_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return <Navigate to="/app" replace />;
  }
  const routeMod = moduleForRoute(path);
  if (routeMod && modules[routeMod] === false && user.role !== "admin") {
    return <Navigate to="/app" replace />;
  }

  const setPreviewMode = (mode) => {
    try { sessionStorage.setItem("nxb.admin.preview_mode", mode); } catch { /* ignore */ }
    setAdminPreviewType(mode);
    window.dispatchEvent(new CustomEvent("nxb:admin-preview-change", { detail: mode }));
  };

  const returnToAdmin = () => {
    const cid = impersonation?.customerId;
    endImpersonation();
    try { sessionStorage.removeItem("nxb.admin.customer_view"); } catch { /* ignore */ }
    navigate(cid ? `/admin/customers/${cid}` : "/admin");
  };

  // Global Broadcast Announcement visibility
  const ann = config.announcement || {};
  const showAnnouncement =
    ann.enabled &&
    Boolean(ann.message?.trim()) &&
    dismissedMsg !== ann.message &&
    (ann.audience === "all" ||
      (ann.audience === "personal" && !isOrgMode) ||
      (ann.audience === "organization" && isOrgMode));

  const annToneClasses =
    ann.tone === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-950"
      : ann.tone === "promo" || ann.tone === "success"
        ? "border-emerald-200 bg-emerald-50 text-emerald-950"
        : "border-brand-200 bg-brand-50 text-brand-950";

  return (
    <DashboardShell nav={filteredNav} variant="customer">
      {isAdminPreview && !impersonation && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs text-brand-900">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 font-medium">
              <ShieldCheck size={15} className="text-brand-600" />
              Admin universal preview ({user.email})
            </span>
            {config.maintenance?.enabled && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                <Wrench size={11} /> Maintenance Mode ON
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-brand-200 bg-white p-0.5">
              {[
                { id: "personal", label: "Personal", icon: User },
                { id: "organization", label: "Organization", icon: Building2 },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPreviewMode(m.id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition",
                    adminPreviewType === m.id ? "bg-brand-600 text-white" : "text-navy-600 hover:bg-surface-muted"
                  )}
                >
                  <m.icon size={12} />
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={returnToAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
            >
              <ArrowLeft size={13} />
              Return to Admin
            </button>
          </div>
        </div>
      )}

      {showAnnouncement && (
        <div className={cn("mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs", annToneClasses)}>
          <div className="flex min-w-0 items-center gap-2.5">
            <Megaphone size={15} className="shrink-0" />
            <p className="font-medium leading-snug">
              {ann.title ? <><strong className="font-semibold">{ann.title}.</strong>{" "}</> : null}
              {ann.message}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {ann.cta_label && ann.cta_url && (
              ann.cta_url.startsWith("/") ? (
                <Link to={ann.cta_url} className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 font-semibold shadow-sm hover:bg-white">
                  {ann.cta_label} <ArrowRight size={12} />
                </Link>
              ) : (
                <a href={ann.cta_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 font-semibold shadow-sm hover:bg-white">
                  {ann.cta_label} <ArrowRight size={12} />
                </a>
              )
            )}
            <button type="button" onClick={() => setDismissedMsg(ann.message)} aria-label="Dismiss announcement" className="rounded p-1 opacity-70 hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <Outlet />
    </DashboardShell>
  );
}
