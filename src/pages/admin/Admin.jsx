import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Users2, DollarSign, Wallet, BadgeCheck, Megaphone, Receipt, Activity, SlidersHorizontal,
  UserCog, ShieldAlert, Building2, TrendingUp, CheckCircle2, XCircle,
  ArrowLeft, Plus, Save, Ban, Server, Zap, RefreshCw, KeyRound, Download, Eye, Minus,
  User, Wrench, Smartphone, Radio, ShieldCheck, ArrowRight, Layers, Clock,
  OctagonPause, Play, Check, MessageSquare, Route, Lock,
} from "lucide-react";
import { cn } from "../../lib/cn";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import Tabs from "../../components/ui/Tabs";
import DataTable from "../../components/ui/DataTable";
import { Field, Input, Select, Toggle } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { fmtInt, fmtGhs, fmtDate, fmtDateTime, relTime } from "../../lib/format";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { useAuth } from "../../lib/auth.jsx";
import { useSystemConfig } from "../../lib/systemConfig.jsx";
import { smm, saveProviderSettings } from "../../services/provider";
import { checkGatewayBalance } from "../../services/smsGateway";
import { AdminRecommendationsWidget, PageRecommendationBanner } from "./Recommendations";
import SystemControl from "./SystemControl";

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function PauseSendingModal({ open, onClose }) {
  const { pauseAllSending } = useSystemConfig();
  const toast = useToast();
  const [pauseReason, setPauseReason] = useState("");
  const [confirmationText, setConfirmationText] = useState("");
  const [saving, setSaving] = useState(false);
  const isConfirmed = confirmationText.trim().toUpperCase() === "PAUSE";
  const closeAndReset = () => { setPauseReason(""); setConfirmationText(""); onClose(); };
  const handleConfirm = async () => {
    setSaving(true);
    const res = await pauseAllSending(pauseReason.trim());
    setSaving(false);
    if (res?.error) return toast.error(res.error);
    toast.success("All non-admin sending and orders paused live");
    closeAndReset();
  };
  return (
    <Modal
      open={open}
      onClose={closeAndReset}
      title="Pause all sending?"
      subtitle="Immediately pauses customer workspaces, SMS gateway, and reseller APIs."
      footer={
        <>
          <Button variant="outline" onClick={closeAndReset}>Cancel</Button>
          <Button variant="danger" icon={OctagonPause} loading={saving} disabled={!isConfirmed} onClick={handleConfirm}>
            Pause sending
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-navy-700">
          Non-admin customer dashboards and Edge Functions (TxtConnect SMS, Reseller Proxy, and API v2) are paused immediately while Admins retain full control.
        </p>
        <Field label="Reason" hint="Shown to customers and recorded in admin_audit_logs.">
          <Input value={pauseReason} onChange={(e) => setPauseReason(e.target.value)} placeholder="Suspected spam wave or emergency maintenance" />
        </Field>
        <Field label={<>Type <span className="font-mono font-semibold">PAUSE</span> to confirm</>}>
          <Input value={confirmationText} onChange={(e) => setConfirmationText(e.target.value)} autoComplete="off" />
        </Field>
      </div>
    </Modal>
  );
}

const QUICK_CONTROLS = [
  { to: "/admin/messages", icon: MessageSquare, title: "Find a message", description: "Search every SMS & delivery trail" },
  { to: "/admin/routing", icon: Route, title: "Routing & gateways", description: "Control TxtConnect & reseller routes" },
  { to: "/admin/compliance", icon: ShieldCheck, title: "Compliance", description: "Blocked phrases, numbers & queue" },
  { to: "/admin/announcements", icon: Radio, title: "Tell customers", description: "Publish a live banner in the app" },
  { to: "/admin/security", icon: Lock, title: "Security controls", description: "OTP gate, IP rules & emergencies" },
  { to: "/admin/roles", icon: KeyRound, title: "Roles & permissions", description: "Configure admin permission matrix" },
];

// ─────────────────────────────────────────────────────────────────────────────
// 1. Admin Overview (/admin) — Pro Executive Operations Command
// ─────────────────────────────────────────────────────────────────────────────
export function AdminOverview() {
  const navigate = useNavigate();
  const { config, resumeAllSending } = useSystemConfig();
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [live, setLive] = useState({
    customers: 0,
    personalCount: 0,
    orgCount: 0,
    unverifiedCount: 0,
    suspendedCount: 0,
    pendingSenders: 0,
    walletFloat: 0,
    upstreamBalance: null,
    txtUnits: null,
    revenue: 0,
    cost: 0,
    profit: 0,
    productRev: { smm: 0, sms: 0, email: 0, gateway: 0 },
    totalOrders: 0,
    waitingOrders: 0,
    smsCount: 0,
    recentUsers: [],
    recentOrders: [],
    refreshedAt: new Date().toISOString(),
  });

  const loadLive = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [profRes, walRes, smmRes, smsRes, emailRes, msgRes, senderRes, balRes, txtRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, org_name, email, role, account_type, phone_verified, suspended, created_at").order("created_at", { ascending: false }),
        supabase.from("wallets").select("user_id, cash_balance"),
        supabase.from("smm_orders").select("id, upstream_order_id, service_name, cost, sell, refunded_amount, status, created_at, profiles(org_name, email)").order("created_at", { ascending: false }).limit(200),
        supabase.from("sms_orders").select("id, upstream_id, service_name, country_name, cost, sell, refunded_amount, status, created_at, profiles(org_name, email)").order("created_at", { ascending: false }).limit(200),
        supabase.from("email_orders").select("id, upstream_id, site, domain, cost, sell, refunded_amount, status, created_at, profiles(org_name, email)").order("created_at", { ascending: false }).limit(200),
        supabase.from("sms_messages").select("id, cost_ghs").limit(500),
        supabase.from("sender_ids").select("id, status").eq("status", "pending"),
        smm.balance().catch(() => ({ error: "Unavailable" })),
        checkGatewayBalance().catch(() => ({ error: "Unavailable" })),
      ]);

      const profiles = profRes.data || [];
      const wallets = walRes.data || [];
      const smmRows = smmRes.data || [];
      const smsRows = smsRes.data || [];
      const emailRows = emailRes.data || [];
      const msgRows = msgRes.data || [];

      const nonAdmins = profiles.filter((p) => p.role !== "admin");
      const personalCount = nonAdmins.filter((p) => p.account_type !== "organization").length;
      const orgCount = nonAdmins.filter((p) => p.account_type === "organization").length;
      const unverifiedCount = nonAdmins.filter((p) => !p.phone_verified).length;
      const suspendedCount = nonAdmins.filter((p) => p.suspended).length;

      const walletFloat = wallets.reduce((a, w) => a + Number(w.cash_balance || 0), 0);
      const calcNet = (rows) =>
        rows.reduce(
          (acc, r) => {
            const refunded = ["refunded", "cancelled", "failed", "Canceled"].includes(r.status);
            const netSell = refunded ? 0 : Math.max(0, Number(r.sell || 0) - Number(r.refunded_amount || 0));
            const netCost = refunded ? 0 : Number(r.cost || 0);
            return { sell: acc.sell + netSell, cost: acc.cost + netCost };
          },
          { sell: 0, cost: 0 }
        );

      const nSmm = calcNet(smmRows);
      const nSms = calcNet(smsRows);
      const nEmail = calcNet(emailRows);
      const gatewayRev = msgRows.reduce((a, m) => a + Number(m.cost_ghs || 0), 0);
      const revenue = nSmm.sell + nSms.sell + nEmail.sell + gatewayRev;
      const cost = nSmm.cost + nSms.cost + nEmail.cost;

      const waitingOrders =
        smsRows.filter((r) => r.status === "waiting").length +
        emailRows.filter((r) => r.status === "waiting").length +
        smmRows.filter((r) => ["Pending", "In progress", "Processing"].includes(r.status)).length;

      const recentOrders = [
        ...smmRows.slice(0, 5).map((r) => ({
          id: `smm-${r.id}`,
          product: "SMM",
          title: r.service_name || `#${r.upstream_order_id}`,
          customer: r.profiles?.org_name || r.profiles?.email || "Customer",
          sell: Number(r.sell || 0),
          status: r.status,
          at: r.created_at,
        })),
        ...smsRows.slice(0, 5).map((r) => ({
          id: `sms-${r.id}`,
          product: "SMS",
          title: `${r.service_name || "SMS"} · ${r.country_name || ""}`,
          customer: r.profiles?.org_name || r.profiles?.email || "Customer",
          sell: Number(r.sell || 0),
          status: r.status,
          at: r.created_at,
        })),
        ...emailRows.slice(0, 5).map((r) => ({
          id: `email-${r.id}`,
          product: "Email",
          title: `${r.site} (${r.domain})`,
          customer: r.profiles?.org_name || r.profiles?.email || "Customer",
          sell: Number(r.sell || 0),
          status: r.status,
          at: r.created_at,
        })),
      ]
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .slice(0, 6);

      setLive({
        customers: profiles.length,
        personalCount,
        orgCount,
        unverifiedCount,
        suspendedCount,
        pendingSenders: (senderRes.data || []).length,
        walletFloat,
        upstreamBalance: balRes && !balRes.error ? Number(balRes.balance) : null,
        txtUnits: txtRes && !txtRes.error ? Number(txtRes.sms ?? 0) : null,
        revenue,
        cost,
        profit: revenue - cost,
        productRev: { smm: nSmm.sell, sms: nSms.sell, email: nEmail.sell, gateway: gatewayRev },
        totalOrders: smmRows.length + smsRows.length + emailRows.length,
        waitingOrders,
        smsCount: msgRows.length,
        recentUsers: profiles.slice(0, 5),
        recentOrders,
        refreshedAt: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLive();
  }, [loadLive]);

  const enterPreview = (mode) => {
    try {
      sessionStorage.setItem("nxb.admin.customer_view", "1");
      sessionStorage.setItem("nxb.admin.preview_mode", mode);
    } catch { /* ignore */ }
    navigate("/app");
  };

  const modules = config.modules || {};
  const enabledModules = Object.values(modules).filter((v) => v !== false).length;
  const totalModules = Object.keys(modules).length || 9;
  const lowUpstream = live.upstreamBalance !== null && live.upstreamBalance < Number(config.low_balance_threshold || 500);
  const lowTxt = live.txtUnits !== null && live.txtUnits < Number(config.commerce?.low_txtconnect_units || 100);

  const liveSystems = [
    ["Supabase Auth & Postgres", isSupabaseConfigured ? "ok" : "degraded"],
    ["Reseller Proxy & API v2", modules.api_v2 === false ? "API v2 paused" : "ok"],
    ["Upstream (smmlockedin)", live.upstreamBalance !== null ? "ok" : "degraded"],
    ["TxtConnect SMS Gateway", live.txtUnits !== null ? `${fmtInt(live.txtUnits)} units` : "degraded"],
    ["Phone OTP Gate", config.auth?.require_phone_otp !== false ? "Mandatory" : "Bypassed"],
  ];

  return (
    <div className="space-y-5">
      {/* Executive Volta & Gold Command Hero */}
      <section className="on-night nb-night relative overflow-hidden rounded-3xl p-6 text-white shadow-pop sm:p-7">
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn(
                "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1",
                config.maintenance?.enabled
                  ? "bg-amber-400/15 text-amber-200 ring-amber-300/40"
                  : "bg-emerald-400/15 text-emerald-200 ring-emerald-300/40"
              )}>
                <span className={cn("h-2 w-2 rounded-full", config.maintenance?.enabled ? "bg-amber-400" : "bg-emerald-400")} />
                {config.maintenance?.enabled ? "Maintenance Mode Active" : "All Systems Operational"}
              </span>
              {config.announcement?.enabled && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/85">
                  <Megaphone size={12} /> Broadcast Live
                </span>
              )}
              {live.pendingSenders > 0 && (
                <Link to="/admin/senders" className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/30">
                  <Clock size={12} /> {live.pendingSenders} Sender ID{live.pendingSenders === 1 ? "" : "s"} pending
                </Link>
              )}
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              NexBridge Executive Command
            </h1>
            <p className="mt-1.5 text-sm text-white/65">
              Live control over Personal &amp; Organization accounts, dual provider liquidity, margins, modules, and security gates.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button as={Link} to="/admin/config" size="sm" icon={SlidersHorizontal}>System Control</Button>
              {config.maintenance?.enabled ? (
                <Button size="sm" icon={Play} onClick={resumeAllSending}>Resume sending</Button>
              ) : (
                <Button size="sm" variant="outline" className="border-red-400/40 bg-red-500/15 text-red-200 hover:bg-red-500/25" icon={OctagonPause} onClick={() => setIsPauseModalOpen(true)}>
                  Pause all sending
                </Button>
              )}
              <Button size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20" icon={User} onClick={() => enterPreview("personal")}>Personal view</Button>
              <Button size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20" icon={Building2} onClick={() => enterPreview("organization")}>Org view</Button>
              <Button size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20" icon={RefreshCw} loading={loading} onClick={loadLive}>Refresh</Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:min-w-[330px]">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-white/60">smmlockedin Wallet</p>
              <p className="mt-1 font-mono text-lg font-bold text-white">
                {loading ? "…" : live.upstreamBalance !== null ? fmtGhs(live.upstreamBalance) : "—"}
              </p>
              <p className={cn("mt-0.5 text-[11px]", lowUpstream ? "text-amber-300" : "text-emerald-300")}>
                {lowUpstream ? `Below ${fmtGhs(config.low_balance_threshold)}` : "Healthy balance"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-white/60">TxtConnect Gateway</p>
              <p className="mt-1 font-mono text-lg font-bold text-white">
                {loading ? "…" : live.txtUnits !== null ? `${fmtInt(live.txtUnits)} SMS` : "—"}
              </p>
              <p className={cn("mt-0.5 text-[11px]", lowTxt ? "text-amber-300" : "text-emerald-300")}>
                {lowTxt ? `Below ${fmtInt(config.commerce?.low_txtconnect_units || 100)} units` : "Live SMS ready"}
              </p>
            </div>
          </div>
        </div>

        <dl className="relative mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-white/55">Accounts (Personal / Org)</dt>
            <dd className="mt-1 font-display text-xl font-bold">{loading ? "…" : fmtInt(live.customers)}</dd>
            <p className="text-[11px] text-white/55">{fmtInt(live.personalCount)} Personal · {fmtInt(live.orgCount)} Org</p>
          </div>
          <div>
            <dt className="text-xs text-white/55">Customer Wallet Float</dt>
            <dd className="mt-1 font-display text-xl font-bold">{loading ? "…" : fmtGhs(live.walletFloat)}</dd>
            <p className="text-[11px] text-white/55">Live Postgres escrow</p>
          </div>
          <div>
            <dt className="text-xs text-white/55">Platform Revenue / Net</dt>
            <dd className="mt-1 font-display text-xl font-bold">{loading ? "…" : fmtGhs(live.revenue)}</dd>
            <p className="text-[11px] text-emerald-300">Net profit {fmtGhs(live.profit)}</p>
          </div>
          <div>
            <dt className="text-xs text-white/55">Order &amp; SMS Volume</dt>
            <dd className="mt-1 font-display text-xl font-bold">{loading ? "…" : fmtInt(live.totalOrders + live.smsCount)}</dd>
            <p className="text-[11px] text-white/55">{live.waitingOrders} waiting · {live.unverifiedCount} unverified</p>
          </div>
        </dl>
      </section>

      <PauseSendingModal open={isPauseModalOpen} onClose={() => setIsPauseModalOpen(false)} />

      {/* 6-Tile Quick Controls Launchpad */}
      <section aria-label="Quick controls" className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card md:grid-cols-3 xl:grid-cols-6">
        {QUICK_CONTROLS.map((qc) => (
          <Link key={qc.to} to={qc.to} className="group flex flex-col gap-3 bg-white p-4 transition hover:bg-surface-muted/60">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-night text-gold-300 transition group-hover:scale-105">
              <qc.icon size={17} />
            </span>
            <span>
              <span className="block text-sm font-medium text-navy-900">{qc.title}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-navy-500">{qc.description}</span>
            </span>
          </Link>
        ))}
      </section>

      {/* Smart Recommendations Widget */}
      <AdminRecommendationsWidget />

      {/* Product-Line Revenue + Live Control Plane Summary */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue by Product Line" subtitle="Net GHS volume across SMM Growth, SMS Numbers, Email Codes, and Outbound SMS" />
          <CardBody className="grid gap-3 sm:grid-cols-4">
            {[
              ["SMM & Store", live.productRev.smm, "brand"],
              ["SMS Numbers", live.productRev.sms, "amber"],
              ["Email Codes", live.productRev.email, "green"],
              ["TxtConnect SMS", live.productRev.gateway, "navy"],
            ].map(([label, val, tone]) => (
              <div key={label} className="rounded-xl border border-line bg-surface-muted/40 p-3.5">
                <Badge tone={tone}>{label}</Badge>
                <p className="mt-2 font-mono text-lg font-bold text-navy-900">{loading ? "…" : fmtGhs(val)}</p>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Live Control Plane"
            subtitle={`${enabledModules}/${totalModules} modules active`}
            action={<Button as={Link} to="/admin/config" size="sm" variant="ghost" iconRight={ArrowRight}>Configure</Button>}
          />
          <CardBody className="space-y-2 text-xs">
            {[
              ["Maintenance Mode", config.maintenance?.enabled ? "Locked" : "Off", config.maintenance?.enabled ? "amber" : "green"],
              ["Phone OTP Gate", config.auth?.require_phone_otp !== false ? "Required" : "Bypassed", config.auth?.require_phone_otp !== false ? "green" : "amber"],
              ["Google OAuth", config.auth?.allow_google_oauth !== false ? "Enabled" : "Paused", config.auth?.allow_google_oauth !== false ? "green" : "gray"],
              ["Sender ID Policy", config.sms_policy?.auto_approve_senders !== false ? "Auto-approve" : "Manual review", "blue"],
              ["Global Markup / SMS", `+${config.global_markup}% · ${fmtGhs(config.sms_rate_ghs)}`, "navy"],
            ].map(([k, v, tone]) => (
              <div key={k} className="flex items-center justify-between py-1">
                <span className="text-navy-600">{k}</span>
                <Badge tone={tone}>{v}</Badge>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      {/* Recent orders + System status */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent reseller orders" subtitle="Latest SMM, SMS number, and email code orders"
            action={<Button as={Link} to="/admin/reseller-orders" size="sm" variant="ghost">All orders</Button>} />
          {live.recentOrders.length === 0 ? (
            <CardBody className="py-10 text-center text-sm text-navy-500">
              No reseller orders placed yet. Orders from customers or API v2 clients will appear here live.
            </CardBody>
          ) : (
            <div className="divide-y divide-[#f6f1ea]">
              {live.recentOrders.map((o) => (
                <div key={o.id} className="flex items-center gap-3 px-5 py-3">
                  <Badge tone={o.product === "SMM" ? "navy" : o.product === "SMS" ? "amber" : "green"}>{o.product}</Badge>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-900">{o.title}</p>
                    <p className="truncate text-xs text-navy-500">{o.customer} · {relTime(o.at)}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-navy-900">{fmtGhs(o.sell)}</span>
                  <Badge status={o.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="System status" action={<Badge tone="green">Live</Badge>} />
          <div className="divide-y divide-[#f6f1ea]">
            {liveSystems.map(([name, st]) => {
              const isOk = st === "ok";
              const isCustom = st !== "ok" && st !== "degraded";
              return (
                <div key={name} className="flex items-center justify-between px-5 py-[13px]">
                  <span className="text-sm text-navy-800">{name}</span>
                  <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", isOk || isCustom ? "text-emerald-700" : "text-amber-700")}>
                    <span className={cn("h-2 w-2 rounded-full", isOk || isCustom ? "bg-emerald-500" : "bg-amber-500")} />
                    {isCustom ? st : isOk ? "Connected" : "Check config"}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[#f3ece3] px-5 py-3">
            <Button as={Link} to="/admin/provider" size="sm" variant="outline">Provider &amp; secrets</Button>
            <Button as={Link} to="/admin/services" size="sm" variant="ghost">Services &amp; markup</Button>
          </div>
        </Card>
      </div>

      {/* Recent signups */}
      <Card>
        <CardHeader title="Recent customer signups" action={<Button as={Link} to="/admin/customers" size="sm" variant="ghost">All customers</Button>} />
        {live.recentUsers.length === 0 ? (
          <CardBody className="py-8 text-center text-sm text-navy-500">No registered accounts yet.</CardBody>
        ) : (
          <div className="divide-y divide-[#f6f1ea]">
            {live.recentUsers.map((u) => (
              <Link key={u.id} to={`/admin/customers/${u.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-surface-muted/60">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 font-mono text-xs font-bold text-brand-700">
                  {(u.full_name || u.email || "U").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-navy-900">{u.org_name || u.full_name || "Customer"}</p>
                  <p className="truncate text-xs text-navy-500">{u.email}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge tone={u.role === "admin" ? "blue" : u.account_type === "organization" ? "amber" : "navy"}>
                    {u.role === "admin" ? "Admin" : u.account_type === "organization" ? "Organization" : "Personal"}
                  </Badge>
                  {u.role !== "admin" && (
                    <Badge tone={u.phone_verified ? "green" : "gray"}>{u.phone_verified ? "OTP Verified" : "Unverified"}</Badge>
                  )}
                  {u.suspended && <Badge tone="red">Suspended</Badge>}
                </div>
                <span className="hidden shrink-0 font-mono text-xs text-navy-500 sm:inline">{relTime(u.created_at)}</span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Customer Management (/admin/customers) — Bulk Actions + Account Governance
// ─────────────────────────────────────────────────────────────────────────────
export function AdminCustomers() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [filter, setFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [pRes, wRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, org_name, email, phone, role, account_type, phone_verified, suspended, created_at").order("created_at", { ascending: false }),
        supabase.from("wallets").select("user_id, cash_balance"),
      ]);
      const wMap = new Map((wRes.data || []).map((w) => [w.user_id, Number(w.cash_balance || 0)]));
      setRows(
        (pRes.data || []).map((p) => ({
          id: p.id,
          org: p.org_name || p.full_name || p.email,
          email: p.email,
          phone: p.phone || "—",
          plan: p.role === "admin" ? "Admin" : p.account_type === "organization" ? "Organization" : "Personal",
          accountType: p.account_type || "personal",
          role: p.role || "customer",
          phoneVerified: Boolean(p.phone_verified),
          suspended: Boolean(p.suspended),
          cash: wMap.get(p.id) || 0,
          status: p.suspended ? "suspended" : "active",
          joined: p.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (filter === "personal") return rows.filter((r) => r.role !== "admin" && r.accountType === "personal");
    if (filter === "organization") return rows.filter((r) => r.role !== "admin" && r.accountType === "organization");
    if (filter === "admin") return rows.filter((r) => r.role === "admin");
    if (filter === "unverified") return rows.filter((r) => r.role !== "admin" && !r.phoneVerified);
    if (filter === "suspended") return rows.filter((r) => r.suspended);
    return rows;
  }, [rows, filter]);

  const allSelected = filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));
  const toggleSelect = (id) => setSelectedIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const toggleAll = () => setSelectedIds(allSelected ? [] : filtered.map((r) => r.id));

  const bulkSetSuspended = async (suspend) => {
    const targets = rows.filter((r) => selectedIds.includes(r.id) && r.id !== currentUser?.id);
    if (targets.length === 0) return toast.error("No eligible customer accounts selected");
    setBulkBusy(true);
    try {
      await Promise.all(
        targets.map((t) =>
          supabase.rpc("admin_update_customer_account", {
            p_user_id: t.id,
            p_suspended: suspend,
            p_suspended_reason: suspend ? "Bulk suspended by administrator" : "",
          })
        )
      );
      toast.success(`${targets.length} account${targets.length === 1 ? "" : "s"} ${suspend ? "suspended" : "reactivated"}`);
      setSelectedIds([]);
      load();
    } catch (e) {
      toast.error(e?.message || "Bulk update failed");
    } finally {
      setBulkBusy(false);
    }
  };

  const exportSelected = () => {
    const list = rows.filter((r) => selectedIds.includes(r.id));
    downloadCsv(
      `nexbridge-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ["ID", "Account", "Email", "Phone", "Portal", "OTP Verified", "GHS Balance", "Status", "Joined"],
      list.map((r) => [r.id, r.org, r.email, r.phone, r.plan, r.phoneVerified ? "Yes" : "No", r.cash, r.status, r.joined])
    );
    toast.success(`Exported ${list.length} customer record(s)`);
  };

  const columns = [
    {
      key: "select",
      sortable: false,
      header: (
        <input
          type="checkbox"
          aria-label="Select all visible customers"
          checked={allSelected}
          onChange={toggleAll}
          className="h-4 w-4 rounded border-line-strong accent-brand-600"
        />
      ),
      render: (r) => (
        <input
          type="checkbox"
          aria-label={`Select ${r.org}`}
          checked={selectedIds.includes(r.id)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleSelect(r.id)}
          className="h-4 w-4 rounded border-line-strong accent-brand-600"
        />
      ),
    },
    { key: "org", header: "Account", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-xs text-navy-600">{r.email}</p></div> },
    { key: "plan", header: "Portal Type", render: (r) => <Badge tone={r.plan === "Admin" ? "blue" : r.plan === "Organization" ? "amber" : "navy"}>{r.plan}</Badge> },
    { key: "phoneVerified", header: "Phone OTP", render: (r) => r.role === "admin" ? <Badge tone="blue">Exempt</Badge> : <Badge tone={r.phoneVerified ? "green" : "gray"}>{r.phoneVerified ? "Verified" : "Pending"}</Badge> },
    { key: "cash", header: "GHS Balance", align: "right", render: (r) => <span className="font-mono font-medium">{fmtGhs(r.cash || 0)}</span> },
    { key: "status", header: "Status", render: (r) => r.suspended ? <Badge tone="red">Suspended</Badge> : <Badge status="active" /> },
    { key: "joined", header: "Joined", render: (r) => fmtDate(r.joined) },
  ];

  const chips = [
    ["all", `All (${rows.length})`],
    ["personal", `Personal (${rows.filter((r) => r.role !== "admin" && r.accountType === "personal").length})`],
    ["organization", `Organization (${rows.filter((r) => r.role !== "admin" && r.accountType === "organization").length})`],
    ["unverified", `Unverified OTP (${rows.filter((r) => r.role !== "admin" && !r.phoneVerified).length})`],
    ["suspended", `Suspended (${rows.filter((r) => r.suspended).length})`],
  ];

  return (
    <>
      <PageHeader title="Customer & Account Governance" subtitle="Inspect Personal and Organization accounts, select multiple for bulk actions, or click any row for full controls."
        actions={<Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>} />
      <PageRecommendationBanner categories={["growth"]} />
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Total accounts" value={fmtInt(rows.length)} icon={Users2} tone="brand" />
        <StatCard label="Personal accounts" value={fmtInt(rows.filter((c) => c.role !== "admin" && c.accountType === "personal").length)} icon={User} tone="green" />
        <StatCard label="Organizations" value={fmtInt(rows.filter((c) => c.role !== "admin" && c.accountType === "organization").length)} icon={Building2} tone="amber" />
        <StatCard label="Total wallet float" value={fmtGhs(rows.reduce((a, c) => a + Number(c.cash || 0), 0))} icon={Wallet} tone="navy" />
      </StatGroup>

      {selectedIds.length > 0 && (
        <div className="nb-pop-in mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-night px-4 py-2.5 text-sm text-white shadow-lift">
          <span><strong className="font-semibold">{selectedIds.length}</strong> selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="night" icon={Download} onClick={exportSelected}>Export CSV</Button>
            <Button size="sm" variant="night" icon={Check} loading={bulkBusy} onClick={() => bulkSetSuspended(false)}>Reactivate</Button>
            <Button size="sm" variant="danger" icon={Ban} loading={bulkBusy} onClick={() => bulkSetSuspended(true)}>Suspend</Button>
            <button onClick={() => setSelectedIds([])} className="px-2 text-[13px] text-white/60 transition hover:text-white">Clear</button>
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-1.5">
        {chips.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => { setFilter(id); setSelectedIds([]); }}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition",
              filter === id
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-line bg-white text-navy-600 hover:bg-surface-muted"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <DataTable columns={columns} rows={filtered} loading={loading} pageSize={12} searchKeys={["org", "email", "phone", "plan", "status"]} onRowClick={(r) => navigate(`/admin/customers/${r.id}`)} emptyIcon={Users2} />
    </>
  );
}

function CustomerControlRow({ title, description, children }) {
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-sm font-medium text-navy-900">{title}</p>
        <p className="mt-0.5 text-[13px] text-navy-500">{description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Customer Details (/admin/customers/:id) — 6-Tab Live Control Workspace
// ─────────────────────────────────────────────────────────────────────────────
export function AdminCustomerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { startImpersonation, logAdminAction } = useSystemConfig();
  const toast = useToast();
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [activeTab, setActiveTab] = useState("overview");
  const [customer, setCustomer] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [customerSenders, setCustomerSenders] = useState([]);
  const [customerKeys, setCustomerKeys] = useState([]);
  const [customerAudit, setCustomerAudit] = useState([]);
  const [roleUpdating, setRoleUpdating] = useState(false);
  const [govUpdating, setGovUpdating] = useState(false);

  // Wallet adjustment modal state
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustDir, setAdjustDir] = useState("credit");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustMemo, setAdjustMemo] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Suspend modal state
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const isSelf = Boolean(currentUser?.id && customer?.id && currentUser.id === customer.id);

  const loadCustomer = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !id) {
      setCustomer(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [pRes, wRes, smmRes, smsRes, emailRes, ledRes, sidRes, keyRes, audRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, org_name, email, phone, role, account_type, phone_verified, suspended, suspended_reason, created_at").eq("id", id).maybeSingle(),
        supabase.from("wallets").select("cash_balance").eq("user_id", id).maybeSingle(),
        supabase.from("smm_orders").select("id, sell").eq("user_id", id),
        supabase.from("sms_orders").select("id, sell").eq("user_id", id),
        supabase.from("email_orders").select("id, sell").eq("user_id", id),
        supabase.from("wallet_ledger").select("id, type, amount, memo, balance_after, ref_type, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(40),
        supabase.from("sender_ids").select("id, name, purpose, status, created_at").eq("user_id", id).order("created_at", { ascending: false }),
        supabase.from("api_keys").select("id, name, prefix, masked, scope, status, last_used_at, created_at").eq("user_id", id).order("created_at", { ascending: false }),
        supabase.from("admin_audit_logs").select("id, actor_email, action, target, created_at").order("created_at", { ascending: false }).limit(50),
      ]);

      const p = pRes.data;
      if (!p) {
        setCustomer(null);
        setLedger([]);
      } else {
        const smmOrders = smmRes.data || [];
        const smsOrders = smsRes.data || [];
        const emailOrders = emailRes.data || [];
        const totalOrders = smmOrders.length + smsOrders.length + emailOrders.length;
        const totalSpent = [...smmOrders, ...smsOrders, ...emailOrders].reduce((sum, o) => sum + Number(o.sell || 0), 0);
        setCustomer({
          id: p.id,
          org: p.org_name || p.full_name || p.email || "Customer",
          contact: p.full_name || "—",
          email: p.email || "—",
          phone: p.phone || "—",
          role: p.role || "customer",
          accountType: p.account_type || "personal",
          phoneVerified: Boolean(p.phone_verified),
          suspended: Boolean(p.suspended),
          suspendedReason: p.suspended_reason || "",
          cash: Number(wRes.data?.cash_balance || 0),
          totalOrders,
          totalSpent,
          joined: p.created_at,
          status: p.suspended ? "suspended" : "active",
        });
        setLedger(ledRes.data || []);
        setCustomerSenders(sidRes.data || []);
        setCustomerKeys(keyRes.data || []);
        const emailLower = (p.email || "").toLowerCase();
        setCustomerAudit((audRes.data || []).filter((a) => (a.target || "").toLowerCase().includes(emailLower) || (a.target || "").includes(p.id)));
      }
    } catch (e) {
      toast.error(e?.message || "Failed to load customer");
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  const toggleRole = async () => {
    if (!customer || !isSupabaseConfigured || !supabase) return;
    if (isSelf) return toast.error("You cannot demote your own admin account.");
    const nextRole = customer.role === "admin" ? "customer" : "admin";
    setRoleUpdating(true);
    try {
      const { error } = await supabase.rpc("admin_set_role", { p_email: customer.email, p_role: nextRole });
      if (error) throw error;
      setCustomer((prev) => (prev ? { ...prev, role: nextRole } : prev));
      toast.success(`Role updated to ${nextRole}`);
    } catch (e) {
      toast.error(e?.message || "Could not update role");
    } finally {
      setRoleUpdating(false);
    }
  };

  const applyGovernance = async (patch, successMsg) => {
    if (!customer || !supabase) return;
    setGovUpdating(true);
    try {
      const { error } = await supabase.rpc("admin_update_customer_account", {
        p_user_id: customer.id,
        p_account_type: patch.account_type ?? null,
        p_phone_verified: patch.phone_verified ?? null,
        p_suspended: patch.suspended ?? null,
        p_suspended_reason: patch.suspended_reason ?? null,
      });
      if (error) throw error;
      toast.success(successMsg);
      setSuspendOpen(false);
      setSuspendReason("");
      loadCustomer();
    } catch (e) {
      toast.error(e?.message || "Could not update customer governance");
    } finally {
      setGovUpdating(false);
    }
  };

  const revokeCustomerKey = async (keyRow) => {
    if (!supabase) return;
    try {
      const { error } = await supabase.from("api_keys").update({ status: "revoked" }).eq("id", keyRow.id);
      if (error) throw error;
      await logAdminAction("Revoked customer API key", `${customer.email} (${keyRow.masked || keyRow.prefix})`, { api_key_id: keyRow.id });
      toast.success(`Revoked API key "${keyRow.name}"`);
      loadCustomer();
    } catch (e) {
      toast.error(e?.message || "Could not revoke key");
    }
  };

  const sendPasswordReset = async () => {
    if (!supabase || !customer?.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(customer.email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) return toast.error(error.message);
    await logAdminAction("Sent password reset email", customer.email);
    toast.success(`Password reset link sent to ${customer.email}`);
  };

  const applyWalletAdjustment = async () => {
    const val = Number(adjustAmount);
    if (!Number.isFinite(val) || val <= 0) return toast.error("Enter a valid GHS amount greater than 0");
    const delta = adjustDir === "debit" ? -val : val;
    setAdjusting(true);
    try {
      const { data, error } = await supabase.rpc("admin_adjust_wallet", {
        p_user_id: customer.id,
        p_delta: delta,
        p_memo: adjustMemo.trim() || (adjustDir === "credit" ? "Admin wallet credit" : "Admin wallet deduction"),
      });
      if (error) throw error;
      toast.success(`Wallet ${adjustDir === "credit" ? "credited" : "deducted"} · New balance ${fmtGhs(data)}`);
      setAdjustOpen(false);
      setAdjustAmount("");
      setAdjustMemo("");
      loadCustomer();
    } catch (e) {
      const msg = e?.message?.includes("INSUFFICIENT_BALANCE")
        ? "Cannot deduct more than the customer's current wallet balance."
        : e?.message || "Adjustment failed";
      toast.error(msg);
    } finally {
      setAdjusting(false);
    }
  };

  const viewAsCustomer = () => {
    if (!customer) return;
    startImpersonation(customer);
    navigate("/app");
  };

  if (loading) {
    return (
      <>
        <PageHeader title="Loading customer…" subtitle="Fetching live account and wallet data"
          actions={<Button as={Link} to="/admin/customers" variant="outline" icon={ArrowLeft}>Back</Button>} />
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Card key={n}><CardBody className="h-24 animate-pulse bg-surface-muted/40" /></Card>
          ))}
        </div>
      </>
    );
  }

  if (!customer) {
    return (
      <>
        <PageHeader title="Customer not found" subtitle={`No account matched ID ${id || "—"}`}
          actions={<Button as={Link} to="/admin/customers" variant="outline" icon={ArrowLeft}>Back to customers</Button>} />
        <Card>
          <CardBody className="py-10 text-center">
            <p className="text-sm text-navy-600">This customer account does not exist or could not be loaded.</p>
            <Button as={Link} to="/admin/customers" className="mt-4" icon={ArrowLeft}>Return to customer list</Button>
          </CardBody>
        </Card>
      </>
    );
  }

  const initials = customer.org.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "NB";

  const senderColumns = [
    { key: "name", header: "Sender ID", render: (r) => <span className="font-mono font-semibold text-navy-900">{r.name}</span> },
    { key: "purpose", header: "Purpose", render: (r) => <span className="text-navy-700">{r.purpose}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "created_at", header: "Registered", render: (r) => fmtDate(r.created_at) },
  ];

  const apiKeyColumns = [
    { key: "name", header: "Key", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="font-mono text-xs text-navy-500">{r.masked || `${r.prefix}••••`}</p></div> },
    { key: "scope", header: "Scope", render: (r) => <Badge tone="navy">{r.scope || "live"}</Badge> },
    { key: "last_used_at", header: "Last used", render: (r) => r.last_used_at ? relTime(r.last_used_at) : "Never" },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status || "active"} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.status !== "revoked" && (
      <Button size="sm" variant="ghost" icon={Ban} onClick={() => revokeCustomerKey(r)}>Revoke</Button>
    ) },
  ];

  const billingColumns = [
    { key: "created_at", header: "Date", render: (r) => <span className="text-xs text-navy-600">{fmtDateTime(r.created_at)}</span> },
    { key: "memo", header: "Description", render: (r) => <span className="font-medium text-navy-900">{r.memo || r.type}</span> },
    { key: "type", header: "Type", render: (r) => <Badge tone={r.type === "debit" ? "red" : "green"}>{r.type}</Badge> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className={cn("font-mono font-semibold", r.type === "debit" ? "text-red-600" : "text-emerald-600")}>{r.type === "debit" ? "-" : "+"}{fmtGhs(r.amount)}</span> },
    { key: "balance_after", header: "Balance After", align: "right", render: (r) => <span className="font-mono text-xs text-navy-600">{fmtGhs(r.balance_after)}</span> },
  ];

  return (
    <>
      <Link to="/admin/customers" className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-navy-500 transition hover:text-navy-900">
        <ArrowLeft size={14} /> All customers
      </Link>

      <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-night font-display text-lg font-semibold text-gold-300">
            {initials}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[26px] font-semibold leading-tight tracking-display text-navy-900">{customer.org}</h1>
              <Badge status={customer.status} />
              <Badge tone={customer.role === "admin" ? "blue" : customer.accountType === "organization" ? "amber" : "navy"}>
                {customer.role === "admin" ? "Admin" : customer.accountType === "organization" ? "Organization" : "Personal"}
              </Badge>
            </div>
            <p className="mt-1 text-[14px] text-navy-500">
              {customer.email} <span className="text-navy-300">/</span> <span className="font-mono text-[12.5px]">{customer.id.slice(0, 12)}…</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={Eye} onClick={viewAsCustomer}>View as customer</Button>
          <Button variant="outline" icon={Wallet} onClick={() => setAdjustOpen(true)}>Adjust wallet</Button>
          {!isSelf && (
            customer.suspended ? (
              <Button icon={Play} loading={govUpdating} onClick={() => applyGovernance({ suspended: false, suspended_reason: "" }, "Account reactivated")}>Reactivate</Button>
            ) : (
              <Button variant="outline" icon={Ban} className="text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => setSuspendOpen(true)}>Suspend</Button>
            )
          )}
        </div>
      </div>

      {customer.suspended && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <div className="flex items-center gap-2">
            <Ban size={16} className="shrink-0" />
            <span><strong>Account suspended:</strong> {customer.suspendedReason || "Access blocked by administrator."}</span>
          </div>
          <Button size="sm" variant="outline" loading={govUpdating} onClick={() => applyGovernance({ suspended: false, suspended_reason: "" }, "Account reactivated")}>
            Unsuspend account
          </Button>
        </div>
      )}

      <StatGroup columns={4}>
        <StatCard label="Portal Type" value={customer.role === "admin" ? "Admin" : customer.accountType === "organization" ? "Organization" : "Personal"} icon={BadgeCheck} tone="brand" />
        <StatCard label="GHS Balance" value={fmtGhs(customer.cash)} icon={Wallet} tone="navy" />
        <StatCard label="Total orders" value={fmtInt(customer.totalOrders)} icon={Activity} tone="green" />
        <StatCard label="Lifetime spend" value={fmtGhs(customer.totalSpent)} icon={DollarSign} tone="amber" />
      </StatGroup>

      <Tabs
        className="mb-5 mt-7"
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "controls", label: "Controls" },
          { id: "senders", label: "Sender IDs", count: customerSenders.length },
          { id: "keys", label: "API keys", count: customerKeys.length },
          { id: "billing", label: "Billing", count: ledger.length },
          { id: "activity", label: "Activity", count: customerAudit.length },
        ]}
      />

      {activeTab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Recent wallet ledger" subtitle="Latest credits, debits, refunds, and admin adjustments" />
            {ledger.length === 0 ? (
              <CardBody className="py-8 text-center text-sm text-navy-500">No wallet transactions recorded yet.</CardBody>
            ) : (
              <div className="divide-y divide-[#f6f1ea]">
                {ledger.slice(0, 8).map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-navy-900">{row.memo || row.type}</p>
                      <p className="text-xs text-navy-500">{fmtDateTime(row.created_at)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("font-mono font-semibold", row.type === "debit" ? "text-red-600" : "text-emerald-600")}>
                        {row.type === "debit" ? "-" : "+"}{fmtGhs(row.amount)}
                      </p>
                      <p className="font-mono text-[11px] text-navy-500">Bal {fmtGhs(row.balance_after)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Account details" />
            <dl className="divide-y divide-line-soft border-t border-line text-sm">
              {[
                ["Contact", customer.contact],
                ["Organization", customer.org],
                ["Email", customer.email],
                ["Phone", customer.phone],
                ["Portal", customer.accountType],
                ["Phone OTP", customer.phoneVerified ? "Verified" : "Unverified"],
                ["Joined", customer.joined ? fmtDate(customer.joined) : "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-5 py-3">
                  <dt className="text-navy-500">{k}</dt>
                  <dd className="truncate font-medium capitalize text-navy-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      )}

      {activeTab === "controls" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Account & Portal Governance" subtitle="Direct audited Postgres overrides" />
            <ul className="divide-y divide-line-soft border-t border-line">
              <CustomerControlRow
                title="Account portal type"
                description={`Locked as ${customer.accountType}. Switching updates their dashboard & navigation immediately.`}
              >
                <Button
                  size="sm"
                  variant="outline"
                  loading={govUpdating}
                  onClick={() =>
                    applyGovernance(
                      { account_type: customer.accountType === "organization" ? "personal" : "organization" },
                      `Switched account to ${customer.accountType === "organization" ? "Personal" : "Organization"}`
                    )
                  }
                >
                  Switch to {customer.accountType === "organization" ? "Personal" : "Organization"}
                </Button>
              </CustomerControlRow>
              <CustomerControlRow
                title="Phone OTP verification"
                description={customer.phoneVerified ? "Phone is verified via SMS OTP." : "Account is currently waiting at /verify-phone."}
              >
                <Button
                  size="sm"
                  variant="outline"
                  icon={Smartphone}
                  loading={govUpdating}
                  onClick={() =>
                    applyGovernance(
                      { phone_verified: !customer.phoneVerified },
                      customer.phoneVerified ? "Phone OTP reset to unverified" : "Phone manually verified by Admin"
                    )
                  }
                >
                  {customer.phoneVerified ? "Reset OTP" : "Force verify"}
                </Button>
              </CustomerControlRow>
              <CustomerControlRow
                title="Administrator privileges"
                description={isSelf ? "Current admin session cannot self-demote." : `Currently ${customer.role}.`}
              >
                {isSelf ? (
                  <Badge tone="blue">Your session</Badge>
                ) : (
                  <Button size="sm" variant="outline" icon={UserCog} loading={roleUpdating} onClick={toggleRole}>
                    {customer.role === "admin" ? "Demote" : "Promote to admin"}
                  </Button>
                )}
              </CustomerControlRow>
            </ul>
          </Card>

          <Card>
            <CardHeader title="Sign-in & Safety" subtitle="Act on behalf of this customer" />
            <ul className="divide-y divide-line-soft border-t border-line">
              <CustomerControlRow title="View as customer" description="Open their Personal or Organization workspace with an admin return bar.">
                <Button size="sm" variant="outline" icon={Eye} onClick={viewAsCustomer}>Open</Button>
              </CustomerControlRow>
              <CustomerControlRow title="Password reset email" description={`Email ${customer.email} a Supabase recovery link.`}>
                <Button size="sm" variant="outline" icon={KeyRound} onClick={() => setResetConfirmOpen(true)}>Send reset</Button>
              </CustomerControlRow>
              <CustomerControlRow title="Wallet balance adjustment" description="Credit or deduct GHS with full ledger & audit trail.">
                <Button size="sm" variant="outline" icon={Wallet} onClick={() => setAdjustOpen(true)}>Adjust GHS</Button>
              </CustomerControlRow>
            </ul>
          </Card>

          {!isSelf && (
            <Card className="border-red-200 lg:col-span-2">
              <ul>
                <CustomerControlRow
                  title={customer.suspended ? "Reactivate account" : "Suspend account"}
                  description={
                    customer.suspended
                      ? "Restore workspace sign-in, SMS gateway, and API v2 access."
                      : "Immediately blocks workspace sign-in, TxtConnect SMS sending, and API v2 orders. Data & wallet are preserved."
                  }
                >
                  {customer.suspended ? (
                    <Button size="sm" icon={Play} loading={govUpdating} onClick={() => applyGovernance({ suspended: false, suspended_reason: "" }, "Account reactivated")}>
                      Reactivate
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" icon={Ban} className="text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => setSuspendOpen(true)}>
                      Suspend
                    </Button>
                  )}
                </CustomerControlRow>
              </ul>
            </Card>
          )}
        </div>
      )}

      {activeTab === "senders" && <DataTable columns={senderColumns} rows={customerSenders} searchable={false} emptyIcon={BadgeCheck} emptyTitle="No registered Sender IDs" />}
      {activeTab === "keys" && <DataTable columns={apiKeyColumns} rows={customerKeys} searchable={false} emptyIcon={KeyRound} emptyTitle="No API keys issued" />}
      {activeTab === "billing" && <DataTable columns={billingColumns} rows={ledger} searchable={false} emptyIcon={Receipt} emptyTitle="No wallet transactions yet" />}
      {activeTab === "activity" && (
        <Card>
          {customerAudit.length === 0 ? (
            <CardBody className="py-10 text-center text-sm text-navy-500">No admin audit events recorded for this account yet.</CardBody>
          ) : (
            <ul className="divide-y divide-line-soft">
              {customerAudit.map((ev) => (
                <li key={ev.id} className="flex items-start gap-3 px-5 py-3 text-sm">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-navy-900">{ev.action}</p>
                    <p className="truncate font-mono text-[12px] text-navy-500">{ev.actor_email}</p>
                  </div>
                  <span className="shrink-0 text-[12.5px] text-navy-500">{relTime(ev.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Adjust GHS wallet"
        subtitle={`${customer.org} · Current balance ${fmtGhs(customer.cash)}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setAdjustOpen(false)}>Cancel</Button>
            <Button icon={Save} loading={adjusting} onClick={applyWalletAdjustment}>Apply adjustment</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Adjustment type">
            <Select value={adjustDir} onChange={(e) => setAdjustDir(e.target.value)}>
              <option value="credit">Credit (Add GHS)</option>
              <option value="debit">Debit (Deduct GHS)</option>
            </Select>
          </Field>
          <Field label="Amount (GHS)" required>
            <Input type="number" min="0.01" step="0.01" value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} placeholder="50.00" />
          </Field>
          <Field label="Reason / Memo" hint="Recorded in both the customer's wallet ledger and the admin audit log.">
            <Input value={adjustMemo} onChange={(e) => setAdjustMemo(e.target.value)} placeholder="Starter credit / bank transfer deposit / correction" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        title="Suspend customer account"
        subtitle={`Immediately blocks ${customer.email} from workspace access, SMS sending, and API orders.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setSuspendOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              icon={Ban}
              loading={govUpdating}
              onClick={() => applyGovernance({ suspended: true, suspended_reason: suspendReason.trim() || "Suspended by administrator" }, "Account suspended")}
            >
              Confirm suspension
            </Button>
          </>
        }
      >
        <Field label="Suspension reason" hint="Displayed to the customer when they attempt to sign in.">
          <Input value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} placeholder="e.g. Policy violation / pending compliance review" autoFocus />
        </Field>
      </Modal>

      <Confirm
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title="Send password reset email?"
        message={`Send a Supabase password recovery link to ${customer.email}?`}
        confirmLabel="Send reset email"
        onConfirm={sendPasswordReset}
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. SMS Pricing (/admin/pricing) — Live persisted reseller_settings.sms_rate_ghs
// ─────────────────────────────────────────────────────────────────────────────
const SMS_TIERS = [
  { name: "Starter Pack", units: 1000, discount: 0 },
  { name: "Growth Pack", units: 5000, discount: 0.05 },
  { name: "Business Pack", units: 25000, discount: 0.10 },
  { name: "Enterprise Pack", units: 100000, discount: 0.15 },
];

export function AdminPricing() {
  const toast = useToast();
  const [rate, setRate] = useState("0.0400");
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    let alive = true;
    supabase.from("reseller_settings").select("sms_rate_ghs").eq("id", 1).maybeSingle().then(({ data }) => {
      if (!alive) return;
      if (data?.sms_rate_ghs != null) setRate(String(data.sms_rate_ghs));
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const rateNum = Math.max(0, Number(rate) || 0);

  const savePricing = async () => {
    if (!Number.isFinite(rateNum) || rateNum <= 0) return toast.error("Enter a valid per-SMS rate greater than 0");
    if (!isSupabaseConfigured || !supabase) return toast.error("Supabase is not configured");
    setSaving(true);
    try {
      const { error } = await supabase
        .from("reseller_settings")
        .update({ sms_rate_ghs: rateNum, updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) throw error;
      await supabase.rpc("admin_log_action", {
        p_action: "Updated per-SMS rate",
        p_target: "reseller_settings.sms_rate_ghs",
        p_metadata: { sms_rate_ghs: rateNum },
      }).catch(() => {});
      toast.success(`Live per-SMS rate updated to ${fmtGhs(rateNum)}`);
    } catch (e) {
      toast.error(e?.message || "Failed to save SMS rate");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="SMS Pricing"
        subtitle="Manage live per-SMS gateway billing rate stored in Postgres (reseller_settings.sms_rate_ghs)."
        actions={<Button icon={Save} loading={saving} onClick={savePricing}>Save live rate</Button>}
      />
      <PageRecommendationBanner categories={["pricing"]} />

      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Base per-SMS rate" subtitle="Applied per 160-char GSM / 70-char Unicode segment" />
          <CardBody className="space-y-3">
            <Field label="Rate per SMS segment (GHS)">
              <Input type="number" min="0.001" step="0.005" value={rate} disabled={loading} onChange={(e) => setRate(e.target.value)} />
            </Field>
            <p className="text-xs text-navy-600">
              1,000 standard SMS segments cost <span className="font-mono font-semibold text-navy-900">{fmtGhs(rateNum * 1000)}</span>.
            </p>
          </CardBody>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader title="Calculated volume tiers" subtitle="Preview of bundle pricing based on your live base rate" />
          <div className="nb-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#f3ece3] bg-surface-muted/60 text-xs uppercase text-navy-600">
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3 text-right">SMS Segments</th>
                  <th className="px-4 py-3 text-right">Volume Discount</th>
                  <th className="px-4 py-3 text-right">Effective / SMS</th>
                  <th className="px-4 py-3 text-right">Total (GHS)</th>
                </tr>
              </thead>
              <tbody>
                {SMS_TIERS.map((t) => {
                  const eff = rateNum * (1 - t.discount);
                  return (
                    <tr key={t.name} className="border-b border-[#f6f1ea]">
                      <td className="px-4 py-3 font-semibold text-navy-900">{t.name}</td>
                      <td className="px-4 py-3 text-right font-mono">{fmtInt(t.units)}</td>
                      <td className="px-4 py-3 text-right"><Badge tone={t.discount > 0 ? "green" : "navy"}>{t.discount > 0 ? `-${Math.round(t.discount * 100)}%` : "Base"}</Badge></td>
                      <td className="px-4 py-3 text-right font-mono text-navy-700">{fmtGhs(eff)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-brand-700">{fmtGhs(eff * t.units)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Credit / Wallet Management (/admin/credits) — Live Supabase + Atomic RPC
// ─────────────────────────────────────────────────────────────────────────────
export function AdminCredits() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [target, setTarget] = useState(null); // { id, org, email, cash, dir }
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const [pRes, wRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, org_name, email, role").order("created_at", { ascending: false }),
        supabase.from("wallets").select("user_id, cash_balance"),
      ]);
      const wMap = new Map((wRes.data || []).map((w) => [w.user_id, Number(w.cash_balance || 0)]));
      setRows(
        (pRes.data || []).map((p) => ({
          id: p.id,
          org: p.org_name || p.full_name || p.email,
          email: p.email,
          role: p.role === "admin" ? "Admin" : "Customer",
          cash: wMap.get(p.id) || 0,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openModal = (row, dir) => {
    setTarget({ ...row, dir });
    setAmount("");
    setMemo("");
  };

  const submit = async () => {
    if (!target) return;
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) return toast.error("Enter a valid GHS amount greater than 0");
    const delta = target.dir === "debit" ? -val : val;
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc("admin_adjust_wallet", {
        p_user_id: target.id,
        p_delta: delta,
        p_memo: memo.trim() || (target.dir === "credit" ? "Admin wallet credit" : "Admin wallet deduction"),
      });
      if (error) throw error;
      toast.success(`${target.org}: ${target.dir === "credit" ? "+" : "-"}${fmtGhs(val)} · New balance ${fmtGhs(data)}`);
      setTarget(null);
      load();
    } catch (e) {
      toast.error(e?.message?.includes("INSUFFICIENT_BALANCE") ? "Insufficient wallet balance for deduction." : e?.message || "Wallet update failed");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "org", header: "Customer", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-xs text-navy-500">{r.email}</p></div> },
    { key: "role", header: "Role", render: (r) => <Badge tone={r.role === "Admin" ? "blue" : "navy"}>{r.role}</Badge> },
    { key: "cash", header: "GHS Balance", align: "right", render: (r) => <span className="font-mono font-semibold text-navy-900">{fmtGhs(r.cash)}</span> },
    { key: "id", header: "Actions", sortable: false, align: "right", render: (r) => (
      <div className="flex justify-end gap-1.5">
        <Button size="sm" variant="subtle" icon={Plus} onClick={() => openModal(r, "credit")}>Credit</Button>
        <Button size="sm" variant="ghost" icon={Minus} onClick={() => openModal(r, "debit")}>Deduct</Button>
      </div>
    ) },
  ];

  const totalFloat = rows.reduce((a, r) => a + r.cash, 0);
  const funded = rows.filter((r) => r.cash > 0).length;

  return (
    <>
      <PageHeader title="Wallet & Credit Management" subtitle="Credit or deduct live GHS customer wallets with full ledger and audit trail."
        actions={<Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>} />
      <PageRecommendationBanner categories={["growth", "liquidity"]} />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total wallet float" value={fmtGhs(totalFloat)} icon={Wallet} tone="brand" />
        <StatCard label="Funded accounts" value={`${fmtInt(funded)} / ${fmtInt(rows.length)}`} icon={Users2} tone="green" />
        <StatCard label="Zero-balance accounts" value={fmtInt(rows.length - funded)} icon={DollarSign} tone="amber" />
      </div>
      <DataTable columns={columns} rows={rows} loading={loading} pageSize={12} searchKeys={["org", "email", "role"]} emptyIcon={Wallet} />

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target?.dir === "debit" ? "Deduct from GHS wallet" : "Credit GHS wallet"}
        subtitle={target ? `${target.org} (${target.email}) · Current balance ${fmtGhs(target.cash)}` : ""}
        footer={
          <>
            <Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button>
            <Button icon={Save} loading={saving} onClick={submit}>
              {target?.dir === "debit" ? "Deduct GHS" : "Credit GHS"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Amount (GHS)" required>
            <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25.00" autoFocus />
          </Field>
          <Field label="Memo / Reason" hint="Visible in customer wallet ledger and admin audit log.">
            <Input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="Mobile money deposit / welcome bonus / adjustment" />
          </Field>
        </div>
      </Modal>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Sender ID Moderation (/admin/senders) — Live Postgres sender_ids + traffic
// ─────────────────────────────────────────────────────────────────────────────
export function AdminSenders() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [tab, setTab] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectNote, setRejectNote] = useState("");

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const [sRes, mRes] = await Promise.all([
        supabase
          .from("sender_ids")
          .select("id, user_id, name, purpose, status, admin_note, created_at, profiles(org_name, full_name, email, account_type)")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase
          .from("sms_messages")
          .select("sender_id")
          .limit(1000),
      ]);

      const countMap = new Map();
      for (const m of mRes.data || []) {
        const k = String(m.sender_id || "").toUpperCase();
        if (k) countMap.set(k, (countMap.get(k) || 0) + 1);
      }

      setRows(
        (sRes.data || []).map((s) => ({
          id: s.id,
          name: s.name,
          purpose: s.purpose || "General SMS",
          org: s.profiles?.org_name || s.profiles?.full_name || s.profiles?.email || "Customer",
          email: s.profiles?.email || "",
          accountType: s.profiles?.account_type || "personal",
          messages: countMap.get(String(s.name || "").toUpperCase()) || 0,
          status: s.status || "approved",
          adminNote: s.admin_note || "",
          created: s.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const review = async (row, nextStatus, note = "") => {
    if (!supabase) return;
    setBusyId(row.id);
    try {
      const { error } = await supabase.rpc("admin_review_sender_id", {
        p_sender_id: row.id,
        p_status: nextStatus,
        p_note: note,
      });
      if (error) throw error;
      toast.success(`Sender ID "${row.name}" marked ${nextStatus}`);
      setRejectTarget(null);
      setRejectNote("");
      load();
    } catch (e) {
      toast.error(e?.message || "Moderation failed");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(
    () => (tab === "all" ? rows : rows.filter((r) => r.status === tab)),
    [rows, tab]
  );

  const columns = [
    { key: "name", header: "Sender ID", render: (r) => <div><span className="font-mono font-semibold text-navy-900">{r.name}</span><p className="text-[11px] text-navy-500">{r.purpose}</p></div> },
    { key: "org", header: "Account", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-xs text-navy-500">{r.email}</p></div> },
    { key: "accountType", header: "Portal", render: (r) => <Badge tone={r.accountType === "organization" ? "amber" : "navy"}>{r.accountType}</Badge> },
    { key: "messages", header: "Sent", align: "right", render: (r) => fmtInt(r.messages) },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    {
      key: "id",
      header: "Moderation",
      sortable: false,
      align: "right",
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          {r.status !== "approved" && (
            <Button size="sm" variant="subtle" icon={CheckCircle2} loading={busyId === r.id} onClick={() => review(r, "approved")}>
              Approve
            </Button>
          )}
          {r.status !== "rejected" && (
            <Button size="sm" variant="ghost" icon={XCircle} onClick={() => { setRejectTarget(r); setRejectNote(r.adminNote || ""); }}>
              Reject
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Sender ID Moderation"
        subtitle="Approve or reject customer Sender ID registrations across Personal and Organization accounts."
        actions={
          <div className="flex gap-2">
            <Button as={Link} to="/admin/config" variant="outline" size="sm" icon={SlidersHorizontal}>Sender policy</Button>
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {[
          ["all", `All (${rows.length})`],
          ["pending", `Pending (${rows.filter((r) => r.status === "pending").length})`],
          ["approved", `Approved (${rows.filter((r) => r.status === "approved").length})`],
          ["rejected", `Rejected (${rows.filter((r) => r.status === "rejected").length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition",
              tab === k ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-navy-600 hover:bg-surface-muted"
            )}
          >
            {lbl}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        searchKeys={["name", "org", "email", "purpose", "status"]}
        emptyIcon={BadgeCheck}
        emptyTitle="No sender IDs registered yet"
        emptyHint="When Personal or Organization accounts register Sender IDs on /app/senders, they appear here for moderation."
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Sender ID "${rejectTarget?.name || ""}"`}
        subtitle="Explain why this Sender ID was rejected so the customer can submit an approved name."
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              icon={XCircle}
              loading={busyId === rejectTarget?.id}
              onClick={() => review(rejectTarget, "rejected", rejectNote.trim() || "Does not meet sender ID policy")}
            >
              Reject Sender ID
            </Button>
          </>
        }
      >
        <Field label="Rejection reason">
          <Input value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="e.g. Generic or impersonated brand name not allowed" autoFocus />
        </Field>
      </Modal>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Campaign / Outbound SMS Monitoring (/admin/campaigns) — Live sms_messages
// ─────────────────────────────────────────────────────────────────────────────
export function AdminCampaigns() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data } = await supabase
        .from("sms_messages")
        .select("id, provider_message_id, recipient, sender_id, content, segments, cost_ghs, status, created_at, profiles(org_name, email)")
        .order("created_at", { ascending: false })
        .limit(200);
      setRows(
        (data || []).map((m) => ({
          id: m.id,
          org: m.profiles?.org_name || m.profiles?.email || "Customer",
          sender: m.sender_id,
          recipient: m.recipient,
          content: m.content,
          segments: m.segments,
          cost: Number(m.cost_ghs || 0),
          status: m.status,
          created: m.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    downloadCsv(
      `nexbridge-sms-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Date", "Account", "Sender ID", "Recipient", "Segments", "Cost GHS", "Status", "Message"],
      rows.map((r) => [r.created, r.org, r.sender, r.recipient, r.segments, r.cost, r.status, r.content])
    );
  };

  const columns = [
    { key: "created", header: "Sent", render: (r) => <span className="text-xs text-navy-600" title={fmtDateTime(r.created)}>{relTime(r.created)}</span> },
    { key: "org", header: "Customer", render: (r) => <span className="font-medium text-navy-900">{r.org}</span> },
    { key: "sender", header: "Sender", render: (r) => <Badge tone="navy">{r.sender}</Badge> },
    { key: "recipient", header: "Recipient", render: (r) => <span className="font-mono text-xs">{r.recipient}</span> },
    { key: "content", header: "Message", render: (r) => <span className="block max-w-xs truncate text-xs text-navy-700">{r.content}</span> },
    { key: "cost", header: "Cost", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.cost)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
  ];

  const totalCost = rows.reduce((a, r) => a + r.cost, 0);
  const failed = rows.filter((r) => String(r.status).toLowerCase() === "failed").length;

  return (
    <>
      <PageHeader title="Outbound SMS & Campaign Monitoring" subtitle="Live TxtConnect SMS dispatches across all customer accounts."
        actions={
          <div className="flex gap-2">
            {rows.length > 0 && <Button variant="outline" size="sm" icon={Download} onClick={exportCsv}>Export CSV</Button>}
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>
          </div>
        }
      />
      <PageRecommendationBanner categories={["operations"]} />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Messages logged" value={fmtInt(rows.length)} icon={Megaphone} tone="brand" />
        <StatCard label="Total SMS spend" value={fmtGhs(totalCost)} icon={DollarSign} tone="green" />
        <StatCard label="Failed deliveries" value={fmtInt(failed)} icon={XCircle} tone={failed > 0 ? "red" : "navy"} />
      </div>
      <DataTable columns={columns} rows={rows} loading={loading} pageSize={12} searchKeys={["org", "sender", "recipient", "content", "status"]} emptyIcon={Megaphone} emptyTitle="No SMS sent yet" />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. Transaction Monitoring (/admin/transactions) — Live wallet_ledger
// ─────────────────────────────────────────────────────────────────────────────
export function AdminTransactions() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [typeFilter, setTypeFilter] = useState("all");

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data } = await supabase
        .from("wallet_ledger")
        .select("id, type, amount, memo, balance_after, ref_type, created_at, profiles(org_name, email)")
        .order("created_at", { ascending: false })
        .limit(300);
      setRows(
        (data || []).map((t) => ({
          id: t.id,
          customer: t.profiles?.org_name || t.profiles?.email || "Customer",
          email: t.profiles?.email || "",
          type: t.type,
          amount: Number(t.amount || 0),
          balanceAfter: Number(t.balance_after || 0),
          memo: t.memo || t.ref_type || t.type,
          refType: t.ref_type || "wallet",
          date: t.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(
    () => (typeFilter === "all" ? rows : rows.filter((r) => r.type === typeFilter)),
    [rows, typeFilter]
  );

  const credits = rows.filter((r) => r.type !== "debit").reduce((a, r) => a + r.amount, 0);
  const debits = rows.filter((r) => r.type === "debit").reduce((a, r) => a + r.amount, 0);

  const exportCsv = () => {
    downloadCsv(
      `nexbridge-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Date", "Customer", "Email", "Type", "Amount GHS", "Balance After", "Memo"],
      filtered.map((r) => [r.date, r.customer, r.email, r.type, r.amount, r.balanceAfter, r.memo])
    );
  };

  const columns = [
    { key: "date", header: "Date", render: (r) => <span className="text-xs text-navy-600" title={fmtDateTime(r.date)}>{relTime(r.date)}</span> },
    { key: "customer", header: "Customer", render: (r) => <div><p className="font-medium text-navy-900">{r.customer}</p><p className="text-xs text-navy-500">{r.email}</p></div> },
    { key: "memo", header: "Description", render: (r) => <span className="text-sm text-navy-800">{r.memo}</span> },
    { key: "type", header: "Type", render: (r) => <Badge tone={r.type === "debit" ? "red" : "green"}>{r.type}</Badge> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className={cn("font-mono font-semibold", r.type === "debit" ? "text-red-600" : "text-emerald-600")}>{r.type === "debit" ? "-" : "+"}{fmtGhs(r.amount)}</span> },
    { key: "balanceAfter", header: "Balance After", align: "right", render: (r) => <span className="font-mono text-xs text-navy-600">{fmtGhs(r.balanceAfter)}</span> },
  ];

  return (
    <>
      <PageHeader title="Transaction Monitoring" subtitle="Live GHS wallet credits, order debits, refunds, and admin adjustments."
        actions={
          <div className="flex gap-2">
            {filtered.length > 0 && <Button variant="outline" size="sm" icon={Download} onClick={exportCsv}>Export CSV</Button>}
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>
          </div>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total credits / top-ups" value={fmtGhs(credits)} icon={DollarSign} tone="green" />
        <StatCard label="Total order debits" value={fmtGhs(debits)} icon={Receipt} tone="brand" />
        <StatCard label="Ledger entries" value={fmtInt(rows.length)} icon={Activity} tone="navy" />
      </div>
      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        pageSize={12}
        searchKeys={["customer", "email", "memo", "type", "refType"]}
        emptyIcon={Receipt}
        emptyTitle="No wallet transactions yet"
        toolbar={
          <Select className="h-9 w-36 text-xs" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Type filter">
            <option value="all">All types</option>
            <option value="credit">Credits</option>
            <option value="debit">Debits</option>
            <option value="topup">Top-ups</option>
          </Select>
        }
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. API Monitoring (/admin/api) — Live api_keys inventory + order volume
// ─────────────────────────────────────────────────────────────────────────────
export function AdminApi() {
  const toast = useToast();
  const [keys, setKeys] = useState([]);
  const [orderCount, setOrderCount] = useState(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const [kRes, smmRes, smsRes, emailRes] = await Promise.all([
        supabase.from("api_keys").select("id, name, prefix, masked, status, scope, last_used_at, created_at, profiles(org_name, email)").order("created_at", { ascending: false }).limit(200),
        supabase.from("smm_orders").select("id", { count: "exact", head: true }),
        supabase.from("sms_orders").select("id", { count: "exact", head: true }),
        supabase.from("email_orders").select("id", { count: "exact", head: true }),
      ]);
      setKeys(
        (kRes.data || []).map((k) => ({
          id: k.id,
          label: k.name || "API Key",
          prefix: k.masked || (k.prefix ? `${k.prefix}••••••••` : "nxb_live_••••"),
          scope: k.scope || "live",
          owner: k.profiles?.org_name || k.profiles?.email || "Customer",
          email: k.profiles?.email || "",
          lastUsed: k.last_used_at,
          revoked: k.status === "revoked",
          status: k.status || "active",
          created: k.created_at,
        }))
      );
      setOrderCount((smmRes.count || 0) + (smsRes.count || 0) + (emailRes.count || 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const revokeKey = async (row) => {
    if (!supabase) return;
    try {
      const { error } = await supabase.from("api_keys").update({ status: "revoked" }).eq("id", row.id);
      if (error) throw error;
      await supabase.rpc("admin_log_action", {
        p_action: "Revoked customer API key",
        p_target: `${row.owner} (${row.prefix})`,
        p_metadata: { api_key_id: row.id },
      }).catch(() => {});
      toast.success(`Revoked key ${row.label}`);
      load();
    } catch (e) {
      toast.error(e?.message || "Could not revoke key");
    }
  };

  const active = keys.filter((k) => !k.revoked).length;
  const usedRecently = keys.filter((k) => k.lastUsed).length;

  const columns = [
    { key: "owner", header: "Customer", render: (r) => <div><p className="font-medium text-navy-900">{r.owner}</p><p className="text-xs text-navy-500">{r.email}</p></div> },
    { key: "label", header: "Key Label", render: (r) => <div><p className="font-medium text-navy-900">{r.label}</p><p className="font-mono text-xs text-navy-500">{r.prefix}</p></div> },
    { key: "status", header: "Status", render: (r) => <Badge tone={r.revoked ? "red" : "green"}>{r.revoked ? "Revoked" : "Active"}</Badge> },
    { key: "lastUsed", header: "Last Used", render: (r) => r.lastUsed ? relTime(r.lastUsed) : <span className="text-navy-400">Never</span> },
    { key: "created", header: "Created", render: (r) => fmtDate(r.created) },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => !r.revoked ? (
      <Button size="sm" variant="ghost" icon={Ban} onClick={() => revokeKey(r)}>Revoke</Button>
    ) : null },
  ];

  return (
    <>
      <PageHeader title="API Monitoring" subtitle="Live reseller v2 API keys and platform order throughput."
        actions={<Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>} />
      <PageRecommendationBanner categories={["security", "growth"]} />
      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <StatCard label="Active API keys" value={fmtInt(active)} icon={KeyRound} tone="brand" />
        <StatCard label="Total keys issued" value={fmtInt(keys.length)} icon={CheckCircle2} tone="navy" />
        <StatCard label="Keys with traffic" value={fmtInt(usedRecently)} icon={Zap} tone="green" />
        <StatCard label="Total orders processed" value={fmtInt(orderCount)} icon={Activity} tone="amber" />
      </div>
      <DataTable columns={columns} rows={keys} loading={loading} pageSize={12} searchKeys={["owner", "email", "label", "prefix", "status"]} emptyIcon={KeyRound} emptyTitle="No API keys issued yet" />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. System Control Center (/admin/config) — Pro 6-Tab Master Governance
// ─────────────────────────────────────────────────────────────────────────────
export function AdminConfig() {
  return <SystemControl />;
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. Admin Users (/admin/users) — Live profiles where role = 'admin'
// ─────────────────────────────────────────────────────────────────────────────
export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, org_name, email, role, created_at")
        .eq("role", "admin")
        .order("created_at", { ascending: true });
      setUsers(
        (data || []).map((u) => ({
          id: u.id,
          name: u.full_name || u.org_name || u.email,
          email: u.email,
          role: "Administrator",
          status: "active",
          joined: u.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const promote = async () => {
    const clean = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(clean)) return toast.error("Enter a valid email address");
    setSubmitting(true);
    try {
      const { error } = await supabase.rpc("admin_set_role", { p_email: clean, p_role: "admin" });
      if (error) throw error;
      toast.success(`Promoted ${clean} to Administrator`);
      setOpen(false);
      setEmail("");
      load();
    } catch (e) {
      toast.error(e?.message?.includes("USER_NOT_FOUND") ? "No registered user found with that email. Ask them to sign up first." : e?.message || "Could not promote user");
    } finally {
      setSubmitting(false);
    }
  };

  const demote = async (row) => {
    if (row.id === currentUser?.id) return toast.error("You cannot demote your own admin account.");
    try {
      const { error } = await supabase.rpc("admin_set_role", { p_email: row.email, p_role: "customer" });
      if (error) throw error;
      toast.info(`Demoted ${row.email} to customer`);
      load();
    } catch (e) {
      toast.error(e?.message || "Could not demote admin");
    }
  };

  const columns = [
    { key: "name", header: "Administrator", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="text-xs text-navy-600">{r.email}</p></div> },
    { key: "role", header: "Role", render: (r) => <Badge tone="blue">{r.role}</Badge> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "joined", header: "Joined", render: (r) => fmtDate(r.joined) },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.id === currentUser?.id ? (
      <Badge tone="navy">Current session</Badge>
    ) : (
      <Button size="sm" variant="ghost" icon={Ban} onClick={() => demote(r)}>Demote</Button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Admin Users" subtitle="Manage live administrator accounts in Supabase."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>Promote user to admin</Button>} />
      <PageRecommendationBanner categories={["security"]} />
      <DataTable columns={columns} rows={users} loading={loading} searchable={false} emptyIcon={UserCog} />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Promote existing user to Admin"
        subtitle="The user must already have a registered NexBridge account."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button icon={Plus} loading={submitting} onClick={promote}>Grant admin access</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Account email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.com" autoFocus />
          </Field>
        </div>
      </Modal>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. Audit Logs (/admin/audit) — Live admin_audit_logs
// ─────────────────────────────────────────────────────────────────────────────
export function AdminAudit() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data } = await supabase
        .from("admin_audit_logs")
        .select("id, actor_email, action, target, metadata, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      setRows(
        (data || []).map((a) => ({
          id: a.id,
          actor: a.actor_email || "System",
          action: a.action,
          target: a.target || "—",
          detail: a.metadata && Object.keys(a.metadata).length ? JSON.stringify(a.metadata) : "—",
          time: a.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const columns = [
    { key: "actor", header: "Actor", render: (r) => <span className="font-mono text-xs text-navy-800">{r.actor}</span> },
    { key: "action", header: "Action", render: (r) => <span className="font-medium text-navy-900">{r.action}</span> },
    { key: "target", header: "Target", render: (r) => <span className="font-mono text-xs text-navy-700">{r.target}</span> },
    { key: "detail", header: "Metadata", render: (r) => <span className="block max-w-xs truncate font-mono text-[11px] text-navy-500" title={r.detail}>{r.detail}</span> },
    { key: "time", header: "Time", render: (r) => <span title={fmtDateTime(r.time)}>{relTime(r.time)}</span> },
  ];

  return (
    <>
      <PageHeader title="Audit Logs" subtitle="Immutable record of administrative wallet adjustments, role changes, and config updates."
        actions={<Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>} />
      <DataTable columns={columns} rows={rows} loading={loading} pageSize={15} searchKeys={["actor", "action", "target", "detail"]} emptyIcon={ShieldAlert} emptyTitle="No audit events yet" emptyHint="Administrative actions like wallet credits, role changes, and pricing saves are logged here automatically." />
    </>
  );
}
