import { Navigate, Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import DashboardShell from "./DashboardShell";
import { CUSTOMER_NAV } from "../app/nav";
import { useAuth } from "../lib/auth.jsx";

export default function CustomerLayout() {
  const { user, loading } = useAuth();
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
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  return (
    <DashboardShell nav={CUSTOMER_NAV} variant="customer">
      <Outlet />
    </DashboardShell>
  );
}
