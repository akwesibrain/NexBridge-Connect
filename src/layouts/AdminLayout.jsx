import { Navigate, Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import DashboardShell from "./DashboardShell";
import { ADMIN_NAV } from "../app/nav";
import { useAuth } from "../lib/auth.jsx";

export default function AdminLayout() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 size={28} className="animate-spin text-brand-600" />
          <p className="text-sm font-medium text-navy-600">Loading admin console…</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/app" replace />;
  return (
    <DashboardShell nav={ADMIN_NAV} variant="admin">
      <Outlet />
    </DashboardShell>
  );
}
