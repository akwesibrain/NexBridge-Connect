import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquare, CheckCircle2, XCircle, Clock, Ban, RefreshCw, Route, Activity, Zap, AlertTriangle,
  ArrowRightLeft, ShieldCheck, Plus, X, Trash2, Check, Globe2, Monitor, LogOut, Radio, KeyRound, Eye,
  Save, Server, OctagonPause,
} from "lucide-react";
import { cn } from "../../lib/cn";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import DataTable from "../../components/ui/DataTable";
import Tabs from "../../components/ui/Tabs";
import SettingsSection from "../../components/ui/SettingsSection";
import { Field, Input, Select, Textarea, Toggle } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import {
  DEFAULT_ADMIN_PERMISSIONS,
  useSystemConfig,
} from "../../lib/systemConfig.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { smm } from "../../services/provider";
import { checkGatewayBalance } from "../../services/smsGateway";
import { fmtInt, fmtGhs, fmtDate, fmtDateTime, relTime } from "../../lib/format";

/* ─────────────────────────── Message Log (/admin/messages) ─────────────────────────── */

function DeliveryTrail({ message }) {
  const submitted = new Date(message.submittedAt);
  const steps = [
    { label: "Submitted via NexBridge", at: submitted, state: "done" },
    { label: "Dispatched to TxtConnect", at: new Date(submitted.getTime() + 250), state: "done" },
    message.status === "delivered"
      ? { label: "Delivered to handset", at: new Date(submitted.getTime() + 1800), state: "done" }
      : message.status === "failed"
        ? { label: message.providerMsg || "Delivery failed", at: new Date(submitted.getTime() + 1200), state: "failed" }
        : { label: "Waiting for carrier report", at: null, state: "pending" },
  ];
  return (
    <ol className="space-y-4">
      {steps.map((step, i) => (
        <li key={step.label} className="relative flex gap-3 pl-1">
          {i < steps.length - 1 && (
            <span className="absolute left-[9px] top-5 bottom-[-18px] w-px bg-line" aria-hidden="true" />
          )}
          <span
            className={cn(
              "mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white",
              step.state === "done" ? "bg-emerald-500" : step.state === "failed" ? "bg-red-500" : "bg-amber-400"
            )}
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-navy-900">{step.label}</p>
            <p className="text-[12px] text-navy-500">{step.at ? fmtDateTime(step.at) : "Pending"}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function AdminMessages() {
  const toast = useToast();
  const { user } = useAuth();
  const { config, saveSystemConfig, logAdminAction } = useSystemConfig();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedMessage, setSelectedMessage] = useState(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data } = await supabase
        .from("sms_messages")
        .select("id, provider_message_id, recipient, sender_id, content, segments, cost_ghs, status, provider_msg, created_at, profiles(org_name, full_name, email)")
        .order("created_at", { ascending: false })
        .limit(300);
      setRows(
        (data || []).map((m) => ({
          id: m.provider_message_id || m.id.slice(0, 12),
          dbId: m.id,
          customer: m.profiles?.org_name || m.profiles?.full_name || m.profiles?.email || "Customer",
          email: m.profiles?.email || "",
          sender: m.sender_id || "NexBridge",
          recipient: m.recipient || "—",
          content: m.content || "",
          segments: Number(m.segments || 1),
          cost: Number(m.cost_ghs || 0),
          status: String(m.status || "pending").toLowerCase(),
          providerMsg: m.provider_msg || "",
          submittedAt: m.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visibleMessages = useMemo(
    () => (statusFilter === "all" ? rows : rows.filter((m) => m.status === statusFilter)),
    [rows, statusFilter]
  );
  const countByStatus = (s) => rows.filter((m) => m.status === s).length;

  const blockRecipient = async () => {
    if (!selectedMessage) return;
    const current = config.compliance?.blocked_numbers || [];
    const clean = selectedMessage.recipient.replace(/\s+/g, "");
    if (current.some((x) => x.number === clean)) {
      toast.info(`${clean} is already blocked`);
      setSelectedMessage(null);
      return;
    }
    const nextNumbers = [
      { id: `bn-${Date.now()}`, number: clean, reason: "Blocked from Admin Message Log", addedBy: user?.email || "admin", added: new Date().toISOString() },
      ...current,
    ];
    const res = await saveSystemConfig({
      ...config,
      compliance: { ...config.compliance, blocked_numbers: nextNumbers },
    });
    if (res?.error) return toast.error(res.error);
    logAdminAction("Blocked recipient number", clean);
    toast.success(`${clean} added to Compliance blocked numbers`);
    setSelectedMessage(null);
  };

  const columns = [
    { key: "id", header: "Message ID", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.id}</span> },
    { key: "customer", header: "Customer", render: (r) => <span className="font-medium text-navy-900">{r.customer}</span> },
    { key: "sender", header: "Sender", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.sender}</span> },
    { key: "recipient", header: "Recipient", render: (r) => <span className="font-mono text-xs tabular">{r.recipient}</span> },
    { key: "cost", header: "Cost", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.cost)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "submittedAt", header: "Sent", render: (r) => <span className="text-navy-600" title={fmtDateTime(r.submittedAt)}>{relTime(r.submittedAt)}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Message log"
        subtitle="Every TxtConnect SMS across Personal and Organization accounts. Click any row to inspect its delivery trail."
        actions={<Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>}
      />
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Messages logged" value={fmtInt(rows.length)} icon={MessageSquare} tone="brand" />
        <StatCard label="Delivered" value={fmtInt(countByStatus("delivered"))} icon={CheckCircle2} tone="green" />
        <StatCard label="Failed" value={fmtInt(countByStatus("failed"))} icon={XCircle} tone="red" />
        <StatCard label="Pending / queued" value={fmtInt(countByStatus("pending"))} icon={Clock} tone="amber" />
      </StatGroup>

      <DataTable
        key={statusFilter}
        columns={columns}
        rows={visibleMessages}
        loading={loading}
        pageSize={12}
        dense
        searchKeys={["id", "customer", "email", "sender", "recipient", "content"]}
        onRowClick={setSelectedMessage}
        emptyIcon={MessageSquare}
        emptyTitle="No SMS messages logged yet"
        emptyHint="Outbound messages sent via Quick SMS or Bulk SMS appear here in real time."
        toolbar={
          <Tabs
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { id: "all", label: "All", count: rows.length },
              { id: "delivered", label: "Delivered", count: countByStatus("delivered") },
              { id: "failed", label: "Failed", count: countByStatus("failed") },
              { id: "pending", label: "Pending", count: countByStatus("pending") },
            ]}
          />
        }
      />

      <Modal
        open={!!selectedMessage}
        onClose={() => setSelectedMessage(null)}
        size="lg"
        title="Message details"
        subtitle={selectedMessage?.id}
        footer={
          selectedMessage && (
            <>
              <Button variant="outline" onClick={() => setSelectedMessage(null)}>Close</Button>
              <Button variant="outline" icon={Ban} className="text-red-700 hover:bg-red-50" onClick={blockRecipient}>
                Block recipient
              </Button>
            </>
          )
        }
      >
        {selectedMessage && (
          <div className="grid gap-6 sm:grid-cols-[1fr_230px]">
            <div>
              <div className="rounded-2xl rounded-bl-md bg-surface-sunken px-4 py-3 text-sm leading-relaxed text-navy-800">
                {selectedMessage.content}
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {[
                  ["Customer", selectedMessage.customer],
                  ["Sender ID", selectedMessage.sender],
                  ["Recipient", selectedMessage.recipient],
                  ["Segments", `${selectedMessage.segments} part(s)`],
                  ["Billed", fmtGhs(selectedMessage.cost)],
                  ["Status", <Badge key="status" status={selectedMessage.status} />],
                ].map(([detailLabel, detailValue]) => (
                  <div key={detailLabel}>
                    <dt className="text-[12.5px] text-navy-500">{detailLabel}</dt>
                    <dd className="mt-0.5 font-medium text-navy-900">{detailValue}</dd>
                  </div>
                ))}
              </dl>
              {selectedMessage.providerMsg && (
                <p className="mt-4 rounded-lg border border-line bg-surface-muted px-3 py-2 font-mono text-[11.5px] text-navy-600">
                  Gateway response: {selectedMessage.providerMsg}
                </p>
              )}
            </div>
            <div>
              <p className="mb-3 text-[12.5px] font-medium text-navy-500">Delivery trail</p>
              <DeliveryTrail message={selectedMessage} />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

/* ─────────────────────────── Routing & Gateways (/admin/routing) ─────────────────────────── */

const ROUTE_HEALTH_CLASSES = {
  healthy: "text-emerald-700 bg-emerald-500",
  degraded: "text-amber-700 bg-amber-500",
  disabled: "text-navy-500 bg-navy-300",
};

export function AdminRouting() {
  const toast = useToast();
  const { config, saveSystemConfig, logAdminAction } = useSystemConfig();
  const [loading, setLoading] = useState(true);
  const [telemetry, setTelemetry] = useState({
    txtUnits: null,
    txtMs: null,
    smmBal: null,
    smmCount: 0,
    smsOrderCount: 0,
    emailOrderCount: 0,
    gatewayCount: 0,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [txtRes, balRes, smmRes, smsRes, emailRes, msgRes] = await Promise.all([
        checkGatewayBalance().catch(() => ({ error: "Unavailable" })),
        smm.balance().catch(() => ({ error: "Unavailable" })),
        supabase ? supabase.from("smm_orders").select("id", { count: "exact", head: true }) : { count: 0 },
        supabase ? supabase.from("sms_orders").select("id", { count: "exact", head: true }) : { count: 0 },
        supabase ? supabase.from("email_orders").select("id", { count: "exact", head: true }) : { count: 0 },
        supabase ? supabase.from("sms_messages").select("id", { count: "exact", head: true }) : { count: 0 },
      ]);
      setTelemetry({
        txtUnits: txtRes && !txtRes.error ? Number(txtRes.sms ?? 0) : null,
        txtMs: txtRes?.ms || null,
        smmBal: balRes && !balRes.error ? Number(balRes.balance ?? 0) : null,
        smmCount: smmRes.count || 0,
        smsOrderCount: smsRes.count || 0,
        emailOrderCount: emailRes.count || 0,
        gatewayCount: msgRes.count || 0,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const routes = [
    {
      id: "quick_sms",
      name: "TxtConnect Outbound SMS",
      provider: "api.txtconnect.net/dev/api/sms",
      enabled: config.modules?.quick_sms !== false || config.modules?.bulk_sms !== false,
      health: telemetry.txtUnits === null ? "degraded" : telemetry.txtUnits < Number(config.commerce?.low_txtconnect_units || 100) ? "degraded" : "healthy",
      metric1: ["Units left", telemetry.txtUnits !== null ? fmtInt(telemetry.txtUnits) : "—"],
      metric2: ["Latency", telemetry.txtMs ? `${fmtInt(telemetry.txtMs)} ms` : "Live"],
      metric3: ["Dispatched", fmtInt(telemetry.gatewayCount)],
      toggleKeys: ["quick_sms", "bulk_sms"],
      note: "Handles Quick SMS, Bulk SMS campaigns, and Phone OTP verification codes.",
    },
    {
      id: "smm_growth",
      name: "SMM & Digital Store Route",
      provider: "smmlockedin.com/api/v2 (SMM)",
      enabled: config.modules?.smm_growth !== false,
      health: telemetry.smmBal === null ? "degraded" : telemetry.smmBal < Number(config.low_balance_threshold || 500) ? "degraded" : "healthy",
      metric1: ["Provider GHS", telemetry.smmBal !== null ? fmtGhs(telemetry.smmBal) : "—"],
      metric2: ["Markup", `+${config.global_markup}%`],
      metric3: ["Orders", fmtInt(telemetry.smmCount)],
      toggleKeys: ["smm_growth"],
      note: "Executes SMM Order Studio, Refills, and Digital Store packages via reseller-proxy.",
    },
    {
      id: "sms_numbers",
      name: "Foreign SMS Numbers Route",
      provider: "smmlockedin.com/api/v2 (SMS OTP)",
      enabled: config.modules?.sms_numbers !== false,
      health: telemetry.smmBal !== null ? "healthy" : "degraded",
      metric1: ["Provider GHS", telemetry.smmBal !== null ? fmtGhs(telemetry.smmBal) : "—"],
      metric2: ["Auto-Retry", "Enabled"],
      metric3: ["Activations", fmtInt(telemetry.smsOrderCount)],
      toggleKeys: ["sms_numbers"],
      note: "Foreign virtual verification numbers across 180+ apps with automatic refunds.",
    },
    {
      id: "email_codes",
      name: "Disposable Email Codes Route",
      provider: "smmlockedin.com/api/v2 (Email)",
      enabled: config.modules?.email_codes !== false,
      health: telemetry.smmBal !== null ? "healthy" : "degraded",
      metric1: ["Provider GHS", telemetry.smmBal !== null ? fmtGhs(telemetry.smmBal) : "—"],
      metric2: ["Auto-Refund", "Active"],
      metric3: ["Inboxes", fmtInt(telemetry.emailOrderCount)],
      toggleKeys: ["email_codes"],
      note: "Instant disposable verification email inboxes with automatic code extraction.",
    },
  ];

  const toggleRoute = async (route, isEnabled) => {
    const patch = {};
    for (const k of route.toggleKeys) patch[k] = isEnabled;
    const res = await saveSystemConfig({
      ...config,
      modules: { ...config.modules, ...patch },
    });
    if (res?.error) return toast.error(res.error);
    logAdminAction(isEnabled ? "Enabled gateway route" : "Paused gateway route", route.name);
    toast.success(`${route.name} ${isEnabled ? "enabled" : "paused"} live`);
  };

  const enabledCount = routes.filter((r) => r.enabled).length;
  const degradedCount = routes.filter((r) => r.enabled && r.health === "degraded").length;

  return (
    <>
      <PageHeader
        title="Routing & Gateways"
        subtitle="Live provider routes powering TxtConnect SMS and smmlockedin reseller traffic. Toggle any route live."
        actions={
          <div className="flex gap-2">
            <Button as={Link} to="/admin/provider" variant="outline" size="sm" icon={Server}>Provider secrets</Button>
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh telemetry</Button>
          </div>
        }
      />
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Routes enabled" value={`${enabledCount} of ${routes.length}`} icon={Route} tone="green" />
        <StatCard label="TxtConnect units" value={telemetry.txtUnits !== null ? fmtInt(telemetry.txtUnits) : "—"} icon={Zap} tone="brand" />
        <StatCard label="smmlockedin balance" value={telemetry.smmBal !== null ? fmtGhs(telemetry.smmBal) : "—"} icon={Activity} tone="navy" />
        <StatCard label="Attention needed" value={degradedCount} icon={AlertTriangle} tone={degradedCount > 0 ? "amber" : "green"} />
      </StatGroup>

      <div className="grid gap-5 lg:grid-cols-2">
        {routes.map((route) => {
          const state = route.enabled ? route.health : "disabled";
          const [textCls, dotCls] = ROUTE_HEALTH_CLASSES[state].split(" ");
          return (
            <Card key={route.id} className={cn("overflow-hidden", !route.enabled && "opacity-75")}>
              <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5">
                <div>
                  <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-navy-900">{route.name}</h3>
                  <p className="mt-0.5 font-mono text-[11.5px] text-navy-500">{route.provider}</p>
                  <p className={cn("mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium capitalize", textCls)}>
                    <span className={cn("h-2 w-2 rounded-full", dotCls)} />{state}
                  </p>
                </div>
                <Toggle checked={route.enabled} onChange={(v) => toggleRoute(route, v)} label={route.name} />
              </div>
              <dl className="grid grid-cols-3 gap-px border-y border-line bg-line">
                {[route.metric1, route.metric2, route.metric3].map(([mLabel, mVal]) => (
                  <div key={mLabel} className="bg-white px-5 py-3">
                    <dt className="text-[12px] text-navy-500">{mLabel}</dt>
                    <dd className="mt-0.5 font-display text-[18px] font-semibold text-navy-900 tabular">{loading ? "…" : mVal}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-center justify-between gap-3 bg-surface-muted/50 px-5 py-3 text-xs text-navy-600">
                <span>{route.note}</span>
                <Button as={Link} to="/admin/config" size="sm" variant="ghost" icon={ArrowRightLeft}>Rules</Button>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

/* ─────────────────────────── Compliance (/admin/compliance) ─────────────────────────── */

export function AdminCompliance() {
  const toast = useToast();
  const { user } = useAuth();
  const { config, saveSystemConfig, logAdminAction } = useSystemConfig();
  const [activeSection, setActiveSection] = useState("queue");
  const [flagged, setFlagged] = useState([]);
  const [loadingQueue, setLoadingQueue] = useState(isSupabaseConfigured);
  const [newKeyword, setNewKeyword] = useState("");
  const [isAddingNumber, setIsAddingNumber] = useState(false);
  const [numberForm, setNumberForm] = useState({ number: "", reason: "" });

  const blockedPhrases = config.compliance?.blocked_phrases || [];
  const blockedNumbers = config.compliance?.blocked_numbers || [];
  const blockedSenders = config.sms_policy?.blocked_senders || [];

  // Scan recent outbound SMS for any message matching blocked phrases or failed carrier rejection
  const loadQueue = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoadingQueue(false); return; }
    setLoadingQueue(true);
    try {
      const { data } = await supabase
        .from("sms_messages")
        .select("id, sender_id, recipient, content, status, provider_msg, created_at, profiles(org_name, email)")
        .order("created_at", { ascending: false })
        .limit(200);
      const phrases = (config.compliance?.blocked_phrases || []).map((p) => p.toLowerCase());
      const matches = (data || [])
        .map((m) => {
          const text = String(m.content || "").toLowerCase();
          const hit = phrases.find((p) => p && text.includes(p));
          if (!hit && String(m.status).toLowerCase() !== "failed") return null;
          return {
            id: m.id,
            customer: m.profiles?.org_name || m.profiles?.email || "Customer",
            sender: m.sender_id || "NexBridge",
            recipient: m.recipient,
            content: m.content,
            reason: hit ? `Matched blocked phrase "${hit}"` : m.provider_msg || "Carrier delivery failure",
            flaggedAt: m.created_at,
          };
        })
        .filter(Boolean);
      setFlagged(matches);
    } finally {
      setLoadingQueue(false);
    }
  }, [config.compliance?.blocked_phrases]);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  const addPhrase = async (e) => {
    e.preventDefault();
    const phrase = newKeyword.trim().toLowerCase();
    if (!phrase) return;
    if (blockedPhrases.includes(phrase)) return toast.error("That phrase is already blocked");
    const res = await saveSystemConfig({
      ...config,
      compliance: { ...config.compliance, blocked_phrases: [...blockedPhrases, phrase] },
    });
    if (res?.error) return toast.error(res.error);
    logAdminAction("Added blocked phrase", phrase);
    toast.success(`Blocked phrase "${phrase}" saved`);
    setNewKeyword("");
  };

  const removePhrase = async (phrase) => {
    const res = await saveSystemConfig({
      ...config,
      compliance: { ...config.compliance, blocked_phrases: blockedPhrases.filter((x) => x !== phrase) },
    });
    if (res?.error) return toast.error(res.error);
    logAdminAction("Removed blocked phrase", phrase);
  };

  const addBlockedNumber = async () => {
    const clean = numberForm.number.replace(/\s+/g, "");
    if (!/^\+?\d{9,15}$/.test(clean)) return toast.error("Enter a phone number in international format");
    if (!numberForm.reason.trim()) return toast.error("Add a reason");
    const next = [
      { id: `bn-${Date.now()}`, number: clean, reason: numberForm.reason.trim(), addedBy: user?.email || "admin", added: new Date().toISOString() },
      ...blockedNumbers,
    ];
    const res = await saveSystemConfig({
      ...config,
      compliance: { ...config.compliance, blocked_numbers: next },
    });
    if (res?.error) return toast.error(res.error);
    logAdminAction("Blocked number", clean);
    toast.success(`${clean} blocked`);
    setNumberForm({ number: "", reason: "" });
    setIsAddingNumber(false);
  };

  const removeBlockedNumber = async (row) => {
    const res = await saveSystemConfig({
      ...config,
      compliance: { ...config.compliance, blocked_numbers: blockedNumbers.filter((x) => x.id !== row.id) },
    });
    if (res?.error) return toast.error(res.error);
    logAdminAction("Unblocked number", row.number);
    toast.success(`Unblocked ${row.number}`);
  };

  const blockedNumberColumns = [
    { key: "number", header: "Number", render: (r) => <span className="font-mono text-[12.5px] text-navy-900">{r.number}</span> },
    { key: "reason", header: "Reason", render: (r) => <span className="text-navy-700">{r.reason}</span> },
    { key: "addedBy", header: "Added by", render: (r) => <span className="font-mono text-[12px] text-navy-600">{r.addedBy}</span> },
    { key: "added", header: "Added", render: (r) => <span className="text-navy-600">{fmtDate(r.added)}</span> },
    {
      key: "id",
      header: "",
      sortable: false,
      align: "right",
      render: (r) => (
        <Button size="sm" variant="ghost" icon={Trash2} aria-label={`Unblock ${r.number}`} onClick={() => removeBlockedNumber(r)} />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Compliance"
        subtitle="Monitor flagged traffic, manage blocked SMS phrases, and block restricted recipient numbers."
        actions={<Button variant="outline" size="sm" icon={RefreshCw} loading={loadingQueue} onClick={loadQueue}>Rescan traffic</Button>}
      />
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Flagged / failed SMS" value={flagged.length} icon={ShieldCheck} tone="amber" />
        <StatCard label="Blocked phrases" value={blockedPhrases.length} icon={Ban} tone="red" />
        <StatCard label="Blocked numbers" value={blockedNumbers.length} icon={XCircle} tone="red" />
        <StatCard label="Restricted Sender IDs" value={blockedSenders.length} icon={Check} tone="navy" />
      </StatGroup>

      <Tabs
        className="mb-5"
        value={activeSection}
        onChange={setActiveSection}
        tabs={[
          { id: "queue", label: "Review queue", count: flagged.length },
          { id: "keywords", label: "Blocked phrases", count: blockedPhrases.length },
          { id: "numbers", label: "Blocked numbers", count: blockedNumbers.length },
        ]}
      />

      {activeSection === "queue" && (
        flagged.length === 0 ? (
          <Card className="grid place-items-center px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={24} /></span>
            <p className="mt-4 font-medium text-navy-900">The review queue is clear</p>
            <p className="mt-1 text-sm text-navy-500">Outbound SMS matching blocked phrases or carrier rejections will appear here.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {flagged.map((item) => (
              <Card key={item.id} className="overflow-hidden">
                <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-medium text-navy-900">{item.customer}</span>
                      <span className="text-navy-300">/</span>
                      <span className="font-mono text-[12px] text-navy-600">{item.sender}</span>
                      <span className="text-navy-300">/</span>
                      <span className="font-mono text-[12px] text-navy-500">{item.recipient}</span>
                      <span className="text-navy-300">/</span>
                      <span className="text-navy-500">{relTime(item.flaggedAt)}</span>
                    </div>
                    <p className="mt-3 rounded-2xl rounded-bl-md bg-surface-sunken px-4 py-3 text-sm leading-relaxed text-navy-800">{item.content}</p>
                    <p className="mt-3 flex items-center gap-2 text-[13px] text-amber-800"><AlertTriangle size={14} />{item.reason}</p>
                  </div>
                  <div className="flex shrink-0 gap-2 lg:flex-col">
                    <Button
                      size="sm"
                      variant="outline"
                      icon={Check}
                      onClick={() => {
                        setFlagged((cur) => cur.filter((x) => x.id !== item.id));
                        logAdminAction("Dismissed compliance item", item.id);
                        toast.info("Marked reviewed");
                      }}
                    >
                      Mark reviewed
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeSection === "keywords" && (
        <Card>
          <CardHeader title="Blocked phrases" subtitle="Persisted in Postgres system_config.compliance and highlighted in the review queue." />
          <CardBody>
            <form onSubmit={addPhrase} className="flex gap-2">
              <Input value={newKeyword} onChange={(e) => setNewKeyword(e.target.value)} placeholder="Add a word or phrase" aria-label="New blocked phrase" />
              <Button type="submit" icon={Plus}>Add</Button>
            </form>
            <ul className="mt-5 flex flex-wrap gap-2">
              {blockedPhrases.map((keyword) => (
                <li key={keyword} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted py-1 pl-3 pr-1.5 font-mono text-[12.5px] text-navy-800">
                  {keyword}
                  <button aria-label={`Remove ${keyword}`} onClick={() => removePhrase(keyword)} className="rounded-full p-0.5 text-navy-400 transition hover:bg-red-50 hover:text-red-600"><X size={13} /></button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {activeSection === "numbers" && (
        <>
          <DataTable
            columns={blockedNumberColumns}
            rows={blockedNumbers}
            searchKeys={["number", "reason", "addedBy"]}
            emptyIcon={Ban}
            emptyTitle="No blocked numbers"
            emptyHint="Numbers blocked here are saved in your platform compliance list."
            toolbar={<Button size="sm" icon={Plus} onClick={() => setIsAddingNumber(true)}>Block a number</Button>}
          />
          <Modal
            open={isAddingNumber}
            onClose={() => setIsAddingNumber(false)}
            title="Block a number"
            subtitle="Record a restricted or opted-out phone number platform-wide."
            footer={
              <>
                <Button variant="outline" onClick={() => setIsAddingNumber(false)}>Cancel</Button>
                <Button variant="danger" icon={Ban} onClick={addBlockedNumber}>Block number</Button>
              </>
            }
          >
            <div className="space-y-4">
              <Field label="Phone number" required>
                <Input value={numberForm.number} onChange={(e) => setNumberForm({ ...numberForm, number: e.target.value })} placeholder="+233 24 000 0000" />
              </Field>
              <Field label="Reason" required>
                <Input value={numberForm.reason} onChange={(e) => setNumberForm({ ...numberForm, reason: e.target.value })} placeholder="Recipient opted out / fraud report" />
              </Field>
            </div>
          </Modal>
        </>
      )}
    </>
  );
}

/* ─────────────────────────── Platform Security (/admin/security) ─────────────────────────── */

export function AdminSecurity() {
  const toast = useToast();
  const { user } = useAuth();
  const { config, saveSystemConfig, pauseAllSending, logAdminAction } = useSystemConfig();
  const [saving, setSaving] = useState(false);
  const [admins, setAdmins] = useState([]);
  const [newIpRange, setNewIpRange] = useState("");
  const [pendingEmergency, setPendingEmergency] = useState(null);
  const [busyEmergency, setBusyEmergency] = useState(false);

  const [authDraft, setAuthDraft] = useState(() => ({ ...config.auth }));
  const [secDraft, setSecDraft] = useState(() => ({ ...config.security }));

  useEffect(() => {
    setAuthDraft({ ...config.auth });
    setSecDraft({ ...config.security });
  }, [config.auth, config.security]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase
      .from("profiles")
      .select("id, full_name, email, created_at")
      .eq("role", "admin")
      .order("created_at", { ascending: true })
      .then(({ data }) => { if (data) setAdmins(data); });
  }, []);

  const saveSecurity = async () => {
    setSaving(true);
    try {
      const res = await saveSystemConfig({ ...config, auth: authDraft, security: secDraft });
      if (res?.error) throw new Error(res.error);
      toast.success("Platform security & OTP policy saved live");
    } catch (e) {
      toast.error(e?.message || "Failed to save security policy");
    } finally {
      setSaving(false);
    }
  };

  const addIpRange = async (e) => {
    e.preventDefault();
    const clean = newIpRange.trim();
    if (!/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(clean)) {
      return toast.error("Enter an IPv4 address or CIDR range, like 41.215.160.0/24");
    }
    const nextRanges = [...new Set([...(secDraft.allowed_ip_ranges || []), clean])];
    const nextSec = { ...secDraft, allowed_ip_ranges: nextRanges };
    setSecDraft(nextSec);
    setNewIpRange("");
    const res = await saveSystemConfig({ ...config, security: nextSec });
    if (res?.error) toast.error(res.error);
    else {
      logAdminAction("Allowed admin IP range", clean);
      toast.success(`Added ${clean}`);
    }
  };

  const removeIpRange = async (range) => {
    const nextSec = { ...secDraft, allowed_ip_ranges: (secDraft.allowed_ip_ranges || []).filter((x) => x !== range) };
    setSecDraft(nextSec);
    const res = await saveSystemConfig({ ...config, security: nextSec });
    if (!res?.error) logAdminAction("Removed admin IP range", range);
  };

  const runEmergency = async () => {
    setBusyEmergency(true);
    try {
      if (pendingEmergency === "revokeKeys") {
        if (supabase) {
          const { error } = await supabase.from("api_keys").update({ status: "revoked" }).eq("status", "active");
          if (error) throw error;
        }
        await logAdminAction("EMERGENCY: Revoked all active customer API keys", "api_keys");
        toast.success("All active customer API keys revoked immediately");
      } else if (pendingEmergency === "pauseSending") {
        const res = await pauseAllSending("Emergency security pause activated from Platform Security");
        if (res?.error) throw new Error(res.error);
        toast.success("All platform sending & customer access paused");
      } else if (pendingEmergency === "pauseSignups") {
        const res = await saveSystemConfig({
          ...config,
          auth: { ...config.auth, allow_personal_signup: false, allow_org_signup: false },
        });
        if (res?.error) throw new Error(res.error);
        await logAdminAction("EMERGENCY: Locked all new signups", "auth");
        toast.success("New Personal & Organization registrations locked");
      }
    } catch (e) {
      toast.error(e?.message || "Emergency action failed");
    } finally {
      setBusyEmergency(false);
      setPendingEmergency(null);
    }
  };

  const EMERGENCY_ACTIONS = {
    revokeKeys: {
      title: "Revoke every active customer API key?",
      message: "Every external API v2 integration stops immediately until customers generate new keys.",
      confirmLabel: "Revoke all API keys",
    },
    pauseSending: {
      title: "Pause all platform sending & orders?",
      message: "Enables global maintenance lock across all non-admin customer workspaces and Edge Functions immediately.",
      confirmLabel: "Pause platform now",
    },
    pauseSignups: {
      title: "Lock all new account registrations?",
      message: "Disables both Personal and Organization sign-up portals immediately while existing accounts continue working.",
      confirmLabel: "Lock signups",
    },
  };

  return (
    <>
      <PageHeader title="Platform security" subtitle="Live authentication gates, Phone OTP security, admin IP rules, and emergency kill-switches." />

      <SettingsSection
        title="Sign-in & Phone OTP rules"
        description="Enforced live across Email/Password, Google OAuth, and the phone-otp Edge Function."
        footer={<Button size="sm" icon={Save} loading={saving} onClick={saveSecurity}>Save changes</Button>}
      >
        <div className="space-y-5">
          {[
            ["require_phone_otp", "Mandatory Phone OTP for all customer accounts", "Every Email and Google signup must verify a unique phone number via TxtConnect SMS."],
            ["allow_google_oauth", "Allow Google OAuth sign-in", "Show Continue with Google on Personal and Organization portals."],
            ["allow_personal_signup", "Allow Personal Account registrations", "Keep /register/personal open for new signups."],
            ["allow_org_signup", "Allow Organization Account registrations", "Keep /register/organization open for business signups."],
          ].map(([k, title, desc]) => (
            <div key={k} className="flex items-center justify-between gap-6">
              <div>
                <p className="text-sm font-medium text-navy-900">{title}</p>
                <p className="mt-0.5 text-[13px] text-navy-500">{desc}</p>
              </div>
              <Toggle checked={authDraft[k] !== false} onChange={(v) => setAuthDraft((c) => ({ ...c, [k]: v }))} label={title} />
            </div>
          ))}
          <div className="grid gap-4 border-t border-line-soft pt-5 sm:grid-cols-2">
            <Field label="Idle admin session timeout">
              <Select value={String(secDraft.idle_timeout_mins || 30)} onChange={(e) => setSecDraft((c) => ({ ...c, idle_timeout_mins: Number(e.target.value) }))}>
                {[["15", "15 minutes"], ["30", "30 minutes"], ["60", "1 hour"], ["240", "4 hours"]].map(([m, lbl]) => <option key={m} value={m}>{lbl}</option>)}
              </Select>
            </Field>
            <Field label="Minimum password length">
              <Select value={String(secDraft.min_password_length || 8)} onChange={(e) => setSecDraft((c) => ({ ...c, min_password_length: Number(e.target.value) }))}>
                {["8", "10", "12", "16"].map((n) => <option key={n} value={n}>{n} characters</option>)}
              </Select>
            </Field>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Admin IP allowlist" description="Optional list of approved admin office/VPN IPv4 ranges.">
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-navy-900">Enforce IP allowlist policy flag</p>
            <p className="mt-0.5 text-[13px] text-navy-500">Record trusted office CIDR blocks in Postgres security config.</p>
          </div>
          <Toggle
            checked={Boolean(secDraft.enforce_ip_allowlist)}
            onChange={(v) => setSecDraft((c) => ({ ...c, enforce_ip_allowlist: v }))}
            label="Enforce IP allowlist"
          />
        </div>
        <form onSubmit={addIpRange} className="mt-5 flex gap-2">
          <Input value={newIpRange} onChange={(e) => setNewIpRange(e.target.value)} placeholder="41.215.160.0/24" aria-label="IP address or range" className="font-mono" />
          <Button type="submit" variant="outline" icon={Plus}>Add</Button>
        </form>
        {(secDraft.allowed_ip_ranges || []).length > 0 && (
          <ul className="mt-4 divide-y divide-line-soft rounded-xl border border-line">
            {(secDraft.allowed_ip_ranges || []).map((ipRange) => (
              <li key={ipRange} className="flex items-center justify-between px-4 py-2.5">
                <span className="flex items-center gap-2.5 font-mono text-[13px] text-navy-800"><Globe2 size={14} className="text-navy-400" />{ipRange}</span>
                <button aria-label={`Remove ${ipRange}`} onClick={() => removeIpRange(ipRange)} className="rounded p-1 text-navy-400 transition hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </SettingsSection>

      <SettingsSection title="Authorized administrators" description="Live accounts with full Admin Console privileges." flush>
        <ul className="divide-y divide-line-soft">
          {admins.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-4 px-6 py-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-sunken text-navy-600"><Monitor size={17} /></span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-navy-900">
                    {a.full_name || a.email}
                    {a.id === user?.id && <Badge tone="green">Current session</Badge>}
                  </p>
                  <p className="truncate font-mono text-[12px] text-navy-500">{a.email} · Joined {fmtDate(a.created_at)}</p>
                </div>
              </div>
              <Button as={Link} to="/admin/users" size="sm" variant="ghost">Manage</Button>
            </li>
          ))}
        </ul>
      </SettingsSection>

      <SettingsSection title="Emergency actions" description="Immediate live containment actions recorded directly in admin_audit_logs." flush>
        <ul className="divide-y divide-line-soft">
          {Object.entries(EMERGENCY_ACTIONS).map(([actionKey, item]) => (
            <li key={actionKey} className="flex items-center justify-between gap-6 px-6 py-4">
              <div>
                <p className="text-sm font-medium text-navy-900">{item.confirmLabel}</p>
                <p className="mt-0.5 text-[13px] text-navy-500">{item.message}</p>
              </div>
              <Button size="sm" variant="outline" className="shrink-0 text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => setPendingEmergency(actionKey)}>
                {item.confirmLabel}
              </Button>
            </li>
          ))}
        </ul>
      </SettingsSection>

      <Confirm
        danger
        open={!!pendingEmergency}
        onClose={() => !busyEmergency && setPendingEmergency(null)}
        title={EMERGENCY_ACTIONS[pendingEmergency]?.title}
        message={EMERGENCY_ACTIONS[pendingEmergency]?.message}
        confirmLabel={busyEmergency ? "Executing…" : EMERGENCY_ACTIONS[pendingEmergency]?.confirmLabel}
        onConfirm={runEmergency}
      />
    </>
  );
}

/* ─────────────────────────── Announcements Studio (/admin/announcements) ─────────────────────────── */

const SEVERITY_PREVIEW_CLASSES = {
  info: "border-brand-200 bg-brand-50 text-brand-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  promo: "border-emerald-200 bg-emerald-50 text-emerald-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

export function AdminAnnouncements() {
  const toast = useToast();
  const { user } = useAuth();
  const { config, saveSystemConfig, logAdminAction } = useSystemConfig();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    message: "",
    tone: "info",
    audience: "all",
    cta_label: "",
    cta_url: "",
  });

  const active = config.announcement?.enabled && config.announcement?.message ? config.announcement : null;
  const history = config.announcement_history || [];

  const updateField = (k) => (e) => setForm((cur) => ({ ...cur, [k]: e.target.value }));

  const publish = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      return toast.error("Add both a title and a message");
    }
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const nextAnn = {
        enabled: true,
        title: form.title.trim(),
        message: form.message.trim(),
        tone: form.tone,
        audience: form.audience,
        cta_label: form.cta_label.trim(),
        cta_url: form.cta_url.trim(),
        published_at: nowIso,
      };
      const nextHistory = [
        {
          id: `an-${Date.now()}`,
          title: nextAnn.title,
          tone: nextAnn.tone,
          audience: nextAnn.audience,
          publishedAt: nowIso,
          publishedBy: user?.email || "admin",
        },
        ...history,
      ].slice(0, 15);

      const res = await saveSystemConfig({
        ...config,
        announcement: nextAnn,
        announcement_history: nextHistory,
      });
      if (res?.error) throw new Error(res.error);
      logAdminAction("Published broadcast announcement", nextAnn.title, { audience: nextAnn.audience, tone: nextAnn.tone });
      toast.success("Announcement is live across customer workspaces");
      setForm({ title: "", message: "", tone: "info", audience: "all", cta_label: "", cta_url: "" });
    } catch (e) {
      toast.error(e?.message || "Failed to publish announcement");
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    setSaving(true);
    try {
      const res = await saveSystemConfig({
        ...config,
        announcement: { ...config.announcement, enabled: false },
      });
      if (res?.error) throw new Error(res.error);
      logAdminAction("Withdrew broadcast announcement", active?.title || "Announcement");
      toast.success("Announcement withdrawn");
    } catch (e) {
      toast.error(e?.message || "Failed to withdraw announcement");
    } finally {
      setSaving(false);
    }
  };

  const previewTitle = form.title || "Your title";
  const previewMessage = form.message || "Your notice appears here at the top of every targeted customer page.";

  return (
    <>
      <PageHeader
        title="Announcements"
        subtitle="Publish a live banner at the top of Personal and Organization workspaces for drops, maintenance, or updates."
      />

      {active && (
        <Card className="mb-6 overflow-hidden border-emerald-200">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[12.5px] font-medium text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live now · Audience: <span className="capitalize">{active.audience || "all"}</span>
                {active.published_at ? ` · ${relTime(active.published_at)}` : ""}
              </p>
              <p className="mt-1.5 font-medium text-navy-900">{active.title || "Broadcast"}</p>
              <p className="text-sm text-navy-600">{active.message}</p>
            </div>
            <Button variant="outline" icon={X} loading={saving} onClick={withdraw}>Withdraw</Button>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="New announcement" subtitle={active ? "Publishing replaces the active banner." : undefined} />
          <CardBody className="space-y-4">
            <Field label="Title" required>
              <Input value={form.title} onChange={updateField("title")} placeholder="New Digital Store packages live" maxLength={80} />
            </Field>
            <Field label="Message" required hint={`${form.message.length} of 240 characters`}>
              <Textarea rows={3} value={form.message} onChange={updateField("message")} maxLength={240} placeholder="Instant Canva Pro, streaming, and faster TxtConnect routes are now active." />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <Select value={form.tone} onChange={updateField("tone")}>
                  <option value="info">Information</option>
                  <option value="promo">Promo / Launch</option>
                  <option value="warning">Warning / Maintenance</option>
                </Select>
              </Field>
              <Field label="Shown to">
                <Select value={form.audience} onChange={updateField("audience")}>
                  <option value="all">All customers</option>
                  <option value="personal">Personal accounts only</option>
                  <option value="organization">Organization accounts only</option>
                </Select>
              </Field>
              <Field label="CTA button (optional)">
                <Input value={form.cta_label} onChange={updateField("cta_label")} placeholder="Open Store" />
              </Field>
              <Field label="CTA link (optional)">
                <Input value={form.cta_url} onChange={updateField("cta_url")} placeholder="/app/store" />
              </Field>
            </div>
          </CardBody>
          <div className="flex justify-end border-t border-line bg-surface-muted/60 px-5 py-3.5">
            <Button icon={Radio} loading={saving} onClick={publish}>Publish to customers</Button>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Preview" subtitle="How customers will see it" />
            <CardBody>
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="flex h-9 items-center gap-1.5 border-b border-line bg-surface-muted px-3">
                  <span className="h-2 w-2 rounded-full bg-navy-200" />
                  <span className="h-2 w-2 rounded-full bg-navy-200" />
                  <span className="h-2 w-2 rounded-full bg-navy-200" />
                </div>
                <div className={cn("border-b px-4 py-2.5 text-[13px]", SEVERITY_PREVIEW_CLASSES[form.tone] || SEVERITY_PREVIEW_CLASSES.info)}>
                  <strong className="font-semibold">{previewTitle}.</strong> {previewMessage}
                </div>
                <div className="space-y-2 p-4">
                  <div className="h-3 w-1/3 rounded bg-surface-sunken" />
                  <div className="h-3 w-2/3 rounded bg-surface-sunken" />
                  <div className="h-16 rounded-lg bg-surface-muted" />
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Earlier announcements" />
            {history.length === 0 ? (
              <CardBody className="py-6 text-center text-xs text-navy-500">Published announcements will be logged here.</CardBody>
            ) : (
              <ul className="divide-y divide-line-soft border-t border-line">
                {history.map((item) => (
                  <li key={item.id} className="px-5 py-3">
                    <p className="text-sm font-medium text-navy-900">{item.title}</p>
                    <p className="text-[12.5px] text-navy-500">
                      <span className="capitalize">{item.audience}</span>
                      <span className="mx-1.5 text-navy-300">/</span>
                      {fmtDate(item.publishedAt)}
                      <span className="mx-1.5 text-navy-300">/</span>
                      <span className="font-mono text-[11.5px]">{item.publishedBy}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────── Roles & Permissions (/admin/roles) ─────────────────────────── */

export function AdminRoles() {
  const toast = useToast();
  const { config, saveSystemConfig, logAdminAction } = useSystemConfig();
  const [saving, setSaving] = useState(false);
  const roles = config.roles || [];
  const permissionGroups = [...new Set(DEFAULT_ADMIN_PERMISSIONS.map((p) => p.group))];

  const togglePermission = async (role, permissionId) => {
    if (role.id === "super") return toast.info("Super Admin always keeps every permission");
    const hasPermission = role.permissions.includes(permissionId);
    const nextRoles = roles.map((r) =>
      r.id !== role.id
        ? r
        : {
            ...r,
            permissions: hasPermission
              ? r.permissions.filter((id) => id !== permissionId)
              : [...r.permissions, permissionId],
          }
    );
    setSaving(true);
    try {
      const res = await saveSystemConfig({ ...config, roles: nextRoles });
      if (res?.error) throw new Error(res.error);
      logAdminAction(hasPermission ? "Removed role permission" : "Granted role permission", `${role.name}: ${permissionId}`);
    } catch (e) {
      toast.error(e?.message || "Failed to update role matrix");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Roles and permissions"
        subtitle="Define what each administrator tier can access. Saved directly in Postgres system_config."
        actions={<Button as={Link} to="/admin/users" icon={Eye} variant="outline">Manage admin users</Button>}
      />
      <Card className="overflow-hidden">
        <div className="nb-scroll overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-muted/70">
                <th className="px-5 py-3 text-[12.5px] font-medium text-navy-500">Permission</th>
                {roles.map((role) => (
                  <th key={role.id} className="px-4 py-3 text-center align-bottom">
                    <p className="text-[13px] font-semibold text-navy-900">{role.name}</p>
                    <p className="mt-0.5 text-[11.5px] font-normal text-navy-500">
                      {role.permissions.length} of {DEFAULT_ADMIN_PERMISSIONS.length}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            {permissionGroups.map((groupName) => (
              <tbody key={groupName}>
                <tr>
                  <td colSpan={roles.length + 1} className="bg-surface-muted/40 px-5 pb-1.5 pt-4 text-[12px] font-semibold text-navy-500">
                    {groupName}
                  </td>
                </tr>
                {DEFAULT_ADMIN_PERMISSIONS.filter((p) => p.group === groupName).map((perm) => (
                  <tr key={perm.id} className="border-b border-line-soft">
                    <td className="px-5 py-2.5 text-navy-800">{perm.label}</td>
                    {roles.map((role) => {
                      const checked = role.permissions.includes(perm.id);
                      return (
                        <td key={role.id} className="px-4 py-2.5 text-center">
                          <button
                            role="checkbox"
                            aria-checked={checked}
                            aria-label={`${role.name}: ${perm.label}`}
                            disabled={saving}
                            onClick={() => togglePermission(role, perm.id)}
                            className={cn(
                              "inline-grid h-6 w-6 place-items-center rounded-md border transition",
                              checked
                                ? "border-brand-600 bg-brand-600 text-white"
                                : "border-line-strong bg-white text-transparent hover:border-navy-400",
                              role.id === "super" && "cursor-not-allowed opacity-60"
                            )}
                          >
                            <Check size={14} strokeWidth={3} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Card>
      <p className="mt-4 flex items-center gap-2 text-[13px] text-navy-500">
        <KeyRound size={14} /> Super Admin cannot be narrowed, guaranteeing full platform recovery access.
      </p>
    </>
  );
}
