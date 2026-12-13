import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Users2, DollarSign, Wallet, BadgeCheck, Megaphone, Receipt, Activity, SlidersHorizontal,
  UserCog, ShieldAlert, Building2, TrendingUp, AlertTriangle, CheckCircle2, XCircle, Clock,
  ArrowLeft, Plus, Save, Ban, Check, Server, Zap, ChevronRight, LifeBuoy, OctagonPause, Play, Eye, KeyRound,
  Mail, Trash2, Download, RotateCcw, Gauge, MessageSquare, Route, ShieldCheck, Radio, Lock,
} from "lucide-react";
import { cn } from "../../lib/cn";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import DemoNotice from "../../components/ui/DemoNotice";
import Progress from "../../components/ui/Progress";
import Modal from "../../components/ui/Modal";
import DataTable from "../../components/ui/DataTable";
import { Field, Input, Select, Toggle } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import Confirm from "../../components/ui/Confirm";
import { usePlatformControls } from "../../lib/platformControls.jsx";
import { Bars, AreaTrend, Donut } from "../../components/charts/Charts";
import DeltaFlow from "../../components/DeltaFlow";
import Tabs from "../../components/ui/Tabs";
import SettingsSection from "../../components/ui/SettingsSection";
import { fmtInt, fmtGhs, fmtDate, fmtDateTime, relTime, fmtPct } from "../../lib/format";
import {
  ADMIN_STATS, ADMIN_CUSTOMERS, ADMIN_REVENUE, AUDIT_LOGS, ADMIN_USERS, SENDER_IDS,
  CAMPAIGNS, TRANSACTIONS, PACKAGES, API_LOGS, COLORS, NETWORK_SPLIT, API_KEYS,
} from "../../data/mock";

const DEMO = (
  <DemoNotice>Illustrative data. Actions in the admin console are simulated and are not connected to a backend.</DemoNotice>
);

const ATTENTION = [
  { icon: BadgeCheck, title: "Sender ID approvals", desc: "Awaiting review, oldest is 4 days", count: 23, tone: "amber", to: "/admin/senders" },
  { icon: AlertTriangle, title: "Flagged transactions", desc: "Possible fraud or chargebacks", count: 7, tone: "red", to: "/admin/transactions" },
  { icon: LifeBuoy, title: "Support escalations", desc: "Open tickets past SLA", count: 4, tone: "navy", to: "/admin/customers" },
  { icon: SlidersHorizontal, title: "Config change reviews", desc: "Pending approval", count: 2, tone: "navy", to: "/admin/config" },
];
const ATTENTION_COUNT_TONES = { amber: "text-amber-700", red: "text-red-700", navy: "text-navy-900" };
const SYSTEMS = [
  ["SMS gateway", "ok"], ["Delivery webhooks", "ok"], ["Dashboard API", "ok"], ["Reporting", "degraded"],
];
const PLAN_COLORS = { Bronze: "#aeb8b6", Silver: "#66716f", Gold: "#e9a52c", Platinum: "#0d6b5b", Business: "#3fb784" };
const MESSAGES_ROUTED_AT_LOAD = 412908;

function useLiveMessageCount(startingCount) {
  const [messageCount, setMessageCount] = useState(startingCount);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const tickTimer = setInterval(() => setMessageCount((count) => count + 380 + Math.round(Math.random() * 120)), 1000);
    return () => clearInterval(tickTimer);
  }, []);
  return messageCount;
}

function PlatformPulse() {
  const messagesRoutedToday = useLiveMessageCount(MESSAGES_ROUTED_AT_LOAD);
  return (
    <section className="on-night nb-night relative overflow-hidden rounded-3xl text-white shadow-lift">
      <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <p className="flex items-center gap-2 text-[13px] text-white/60">
            <span className="relative flex h-2 w-2"><span className="nb-ping absolute inline-flex h-full w-full rounded-full bg-gold-400" /><span className="relative inline-flex h-2 w-2 rounded-full bg-gold-400" /></span>
            Live platform traffic
          </p>
          <p className="mt-4 font-display text-[44px] font-semibold leading-none tracking-display tabular sm:text-[52px]">{fmtInt(messagesRoutedToday)}</p>
          <p className="mt-2 text-[15px] text-white/60">messages routed today, about 420 every second</p>
          <ul className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {NETWORK_SPLIT.map((network) => (
              <li key={network.id} className="grid grid-cols-[90px_1fr_auto] items-center gap-4 py-2.5 text-sm">
                <span className="font-medium">{network.name}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-gold-400" style={{ width: `${network.share}%` }} /></span>
                <span className="w-36 text-right text-[13px] text-white/60 tabular">{network.share}% of traffic <span className="text-white">{network.deliveryRate}%</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[12px] text-white/40">Bar shows share of traffic; the figure on the right is delivery rate.</p>
        </div>
        <div className="relative -mx-4 hidden aspect-[540/340] sm:block">
          <DeltaFlow idPrefix="admin" className="absolute inset-0 h-full w-full" />
        </div>
      </div>
    </section>
  );
}

const OVERVIEW_KPIS = [
  { label: "Customers", value: fmtInt(ADMIN_STATS.customers), icon: Building2, tone: "brand", trend: 4.2 },
  { label: "Active", value: fmtInt(ADMIN_STATS.active), icon: CheckCircle2, tone: "green", trend: 2.8 },
  { label: "Messages, 30 days", value: "18.4M", icon: Activity, tone: "brand", trend: 11 },
  { label: "Revenue, 30 days", value: `GH₵${(ADMIN_STATS.revenue30 / 1000).toFixed(0)}k`, icon: DollarSign, tone: "amber", trend: 6.5 },
  { label: "Average delivery", value: "97.6%", icon: Zap, tone: "green", trend: 0.4 },
  { label: "Fail rate", value: fmtPct(ADMIN_STATS.failRate), icon: XCircle, tone: "red", trend: -0.6 },
];

function PauseSendingModal({ open, onClose }) {
  const { pauseAllSending } = usePlatformControls();
  const [pauseReason, setPauseReason] = useState("");
  const [confirmationText, setConfirmationText] = useState("");
  const isConfirmed = confirmationText.trim().toUpperCase() === "PAUSE";
  const closeAndReset = () => { setPauseReason(""); setConfirmationText(""); onClose(); };
  return (
    <Modal open={open} onClose={closeAndReset} title="Pause all sending?" subtitle="Every customer, every network, starting now."
      footer={<><Button variant="outline" onClick={closeAndReset}>Cancel</Button><Button variant="danger" icon={OctagonPause} disabled={!isConfirmed} onClick={() => { pauseAllSending(pauseReason.trim()); closeAndReset(); }}>Pause sending</Button></>}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-navy-700">New messages are queued instead of sent, and customers see a notice. Nothing is lost: everything queued goes out when you resume.</p>
        <Field label="Reason" hint="Shown to other admins and kept in the audit log."><Input value={pauseReason} onChange={(event) => setPauseReason(event.target.value)} placeholder="Suspected spam wave on MTN route" /></Field>
        <Field label={<>Type <span className="font-mono font-semibold">PAUSE</span> to confirm</>}><Input value={confirmationText} onChange={(event) => setConfirmationText(event.target.value)} autoComplete="off" /></Field>
      </div>
    </Modal>
  );
}

const QUICK_CONTROLS = [
  { to: "/admin/messages", icon: MessageSquare, title: "Find a message", description: "Search every message on the platform" },
  { to: "/admin/routing", icon: Route, title: "Switch a route", description: "Move a network to its failover" },
  { to: "/admin/compliance", icon: ShieldCheck, title: "Review flagged content", description: "4 messages held for review" },
  { to: "/admin/announcements", icon: Radio, title: "Tell customers", description: "Publish a notice in the app" },
  { to: "/admin/security", icon: Lock, title: "Security controls", description: "Sessions, IP rules, emergencies" },
  { to: "/admin/roles", icon: KeyRound, title: "Roles and permissions", description: "Decide what each admin can do" },
];

export function AdminOverview() {
  const { sendingPause, resumeAllSending } = usePlatformControls();
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const topCustomers = [...ADMIN_CUSTOMERS].sort((first, second) => second.sent30 - first.sent30).slice(0, 5);
  const newestCustomers = [...ADMIN_CUSTOMERS].sort((first, second) => new Date(second.joined) - new Date(first.joined)).slice(0, 5);
  const planMix = Object.entries(
    ADMIN_CUSTOMERS.reduce((countsByPlan, customer) => ({ ...countsByPlan, [customer.plan]: (countsByPlan[customer.plan] || 0) + 1 }), {}),
  ).map(([planName, customerCount]) => ({ name: planName, value: customerCount, color: PLAN_COLORS[planName] }))
    .sort((first, second) => second.value - first.value);
  const planMixTotal = planMix.reduce((total, plan) => total + plan.value, 0);

  return (
    <>
      <PageHeader title="Operations overview" subtitle="Platform-wide health and activity for Nexbridge Connect."
        actions={<>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-navy-700 shadow-card">
            <span className={cn("h-2 w-2 rounded-full", sendingPause ? "bg-red-500" : "bg-emerald-500")} />
            {sendingPause ? "Sending paused" : "All systems operational"}
          </span>
          {sendingPause
            ? <Button icon={Play} onClick={resumeAllSending}>Resume sending</Button>
            : <Button variant="outline" icon={OctagonPause} className="text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => setIsPauseModalOpen(true)}>Pause all sending</Button>}
        </>} />
      {DEMO}
      <PauseSendingModal open={isPauseModalOpen} onClose={() => setIsPauseModalOpen(false)} />

      <PlatformPulse />

      <section aria-label="Quick controls" className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card md:grid-cols-3 xl:grid-cols-6">
        {QUICK_CONTROLS.map((quickControl) => (
          <Link key={quickControl.to} to={quickControl.to} className="group flex flex-col gap-3 bg-white p-4 transition hover:bg-surface-muted/60">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-night text-gold-300 transition group-hover:scale-105"><quickControl.icon size={17} /></span>
            <span>
              <span className="block text-sm font-medium text-navy-900">{quickControl.title}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-navy-500">{quickControl.description}</span>
            </span>
          </Link>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Needs attention" subtitle="Items waiting on an administrator"
            action={<Button as={Link} to="/admin/senders" size="sm" variant="ghost">Review all</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {ATTENTION.map((attentionItem) => (
              <Link key={attentionItem.title} to={attentionItem.to} className="group flex items-center gap-4 px-5 py-3.5 transition hover:bg-surface-muted/60">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted text-navy-600"><attentionItem.icon size={17} strokeWidth={1.8} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-navy-900">{attentionItem.title}</p>
                  <p className="text-[13px] text-navy-500">{attentionItem.desc}</p>
                </div>
                <span className={cn("font-display text-2xl font-semibold tracking-[-0.02em] tabular", ATTENTION_COUNT_TONES[attentionItem.tone])}>{attentionItem.count}</span>
                <ChevronRight size={16} className="shrink-0 text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-navy-600" />
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="System status" action={<Badge tone="green">Operational</Badge>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {SYSTEMS.map(([systemName, systemState]) => (
              <div key={systemName} className="flex items-center justify-between px-5 py-[13px]">
                <span className="text-sm text-navy-800">{systemName}</span>
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", systemState === "ok" ? "text-emerald-700" : "text-amber-700")}>
                  <span className={cn("h-2 w-2 rounded-full", systemState === "ok" ? "bg-emerald-500" : "bg-amber-500")} />
                  {systemState === "ok" ? "Operational" : "Degraded"}
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-5 py-3 text-[12.5px] text-navy-500">99.98% uptime over the last 30 days</div>
        </Card>
      </div>

      <StatGroup columns={6} className="mt-6">
        {OVERVIEW_KPIS.map((kpi) => <StatCard key={kpi.label} {...kpi} />)}
      </StatGroup>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue" subtitle="Monthly, last six months, in Ghana cedis"
            action={<Button as={Link} to="/admin/transactions" size="sm" variant="ghost">Transactions</Button>} />
          <CardBody><AreaTrend height={330} data={ADMIN_REVENUE} series={[{ key: "revenue", name: "Revenue (GHS)", color: COLORS.brand }]} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Customers by plan" subtitle={`${planMixTotal} sampled accounts`} />
          <CardBody>
            <div className="relative">
              <Donut data={planMix} height={190} />
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div><p className="font-display text-[26px] font-semibold leading-none text-navy-900 tabular">{planMixTotal}</p><p className="mt-1 text-[12px] text-navy-500">accounts</p></div>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-line-soft border-t border-line-soft">
              {planMix.map((plan) => (
                <li key={plan.name} className="flex items-center justify-between py-2 text-sm">
                  <span className="flex items-center gap-2.5 text-navy-700"><span className="h-2 w-2 rounded-full" style={{ background: plan.color }} />{plan.name}</span>
                  <span className="text-navy-500 tabular"><span className="font-semibold text-navy-900">{plan.value}</span> / {Math.round((plan.value / planMixTotal) * 100)}%</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Top customers" subtitle="By volume, last 30 days"
            action={<Button as={Link} to="/admin/customers" size="sm" variant="ghost">All</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {topCustomers.map((customer, rankIndex) => (
              <Link key={customer.id} to={`/admin/customers/${customer.id}`} className="flex items-center gap-3 px-5 py-[11px] transition hover:bg-surface-muted/60">
                <span className="w-5 shrink-0 font-display text-sm font-semibold text-navy-300 tabular">{String(rankIndex + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-navy-900">{customer.org}</p><p className="text-[12.5px] text-navy-500">{customer.plan} plan</p></div>
                <span className="text-sm font-semibold text-navy-900 tabular">{fmtInt(customer.sent30)}</span>
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Newest customers" subtitle="Most recent sign-ups"
            action={<Button as={Link} to="/admin/customers" size="sm" variant="ghost">All</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {newestCustomers.map((customer) => (
              <Link key={customer.id} to={`/admin/customers/${customer.id}`} className="flex items-center gap-3 px-5 py-[11px] transition hover:bg-surface-muted/60">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-100 text-[11px] font-semibold text-navy-700">{customer.org.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-navy-900">{customer.org}</p><p className="text-[12.5px] text-navy-500">Joined {relTime(customer.joined)}</p></div>
                <Badge status={customer.status} />
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Recent admin activity" action={<Button as={Link} to="/admin/audit" size="sm" variant="ghost">Audit log</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {AUDIT_LOGS.slice(0, 5).map((auditEntry) => (
              <div key={auditEntry.id} className="flex items-start gap-3 px-5 py-[11px] text-sm">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-navy-900">{auditEntry.action}</p>
                  <p className="truncate text-[12.5px] text-navy-500"><span className="font-mono text-[11.5px]">{auditEntry.target}</span><span className="mx-1.5 text-navy-300">/</span>{relTime(auditEntry.time)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

function CreditAdjustModal({ customer, onClose }) {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [adjustmentType, setAdjustmentType] = useState("add");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const parsedAmount = Number(adjustmentAmount) || 0;
  const balanceAfterAdjustment = customer ? customer.credits + (adjustmentType === "add" ? parsedAmount : -parsedAmount) : 0;

  const applyAdjustment = () => {
    if (parsedAmount <= 0) return toast.error("Enter an amount greater than zero");
    if (!adjustmentReason.trim()) return toast.error("Add a reason for the audit log");
    if (balanceAfterAdjustment < 0) return toast.error("The balance can't go below zero");
    recordAuditEvent(adjustmentType === "add" ? "Credited account" : "Deducted credits", `${customer.org}: ${fmtInt(parsedAmount)}`);
    toast.success(`${adjustmentType === "add" ? "Added" : "Deducted"} ${fmtInt(parsedAmount)} credits (demo)`);
    onClose();
  };

  return (
    <Modal open={!!customer} onClose={onClose} title="Adjust credits" subtitle={customer?.org}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={Save} onClick={applyAdjustment}>Apply</Button></>}>
      {customer && (
        <div className="space-y-4">
          <Field label="Adjustment">
            <Select value={adjustmentType} onChange={(event) => setAdjustmentType(event.target.value)}>
              <option value="add">Add credits</option><option value="deduct">Deduct credits</option>
            </Select>
          </Field>
          <Field label="Amount"><Input type="number" min="1" value={adjustmentAmount} onChange={(event) => setAdjustmentAmount(event.target.value)} placeholder="10000" /></Field>
          <Field label="Reason" hint="Recorded in the audit log."><Input value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)} placeholder="Goodwill credit after outage" /></Field>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-sm">
            <div className="bg-surface-muted px-4 py-3"><dt className="text-[12.5px] text-navy-500">Current balance</dt><dd className="mt-0.5 font-semibold text-navy-900 tabular">{fmtInt(customer.credits)}</dd></div>
            <div className="bg-surface-muted px-4 py-3"><dt className="text-[12.5px] text-navy-500">After adjustment</dt><dd className={cn("mt-0.5 font-semibold tabular", balanceAfterAdjustment < 0 ? "text-red-700" : "text-navy-900")}>{fmtInt(balanceAfterAdjustment)}</dd></div>
          </dl>
        </div>
      )}
    </Modal>
  );
}

const statusFilterTabs = (records, statuses) => [
  { id: "all", label: "All", count: records.length },
  ...statuses.map((statusName) => ({
    id: statusName,
    label: statusName.charAt(0).toUpperCase() + statusName.slice(1),
    count: records.filter((record) => record.status === statusName).length,
  })),
];

export function AdminCustomers() {
  const navigate = useNavigate();
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [customers, setCustomers] = useState(ADMIN_CUSTOMERS);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedCustomerIds, setSelectedCustomerIds] = useState([]);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ org: "", contact: "", email: "", plan: "Silver", credits: "1000" });
  const visibleCustomers = statusFilter === "all" ? customers : customers.filter((customer) => customer.status === statusFilter);
  const areAllVisibleSelected = visibleCustomers.length > 0 && visibleCustomers.every((customer) => selectedCustomerIds.includes(customer.id));

  const toggleCustomerSelection = (customerId) => setSelectedCustomerIds((current) =>
    current.includes(customerId) ? current.filter((id) => id !== customerId) : [...current, customerId]);
  const toggleAllVisible = () => setSelectedCustomerIds(areAllVisibleSelected ? [] : visibleCustomers.map((customer) => customer.id));

  const setStatusForSelected = (newStatus) => {
    setCustomers((current) => current.map((customer) => (selectedCustomerIds.includes(customer.id) ? { ...customer, status: newStatus } : customer)));
    recordAuditEvent(newStatus === "suspended" ? "Suspended customers" : "Reactivated customers", `${selectedCustomerIds.length} accounts`);
    toast.success(`${selectedCustomerIds.length} customer${selectedCustomerIds.length === 1 ? "" : "s"} ${newStatus === "suspended" ? "suspended" : "reactivated"} (demo)`);
    setSelectedCustomerIds([]);
  };

  const exportSelectedCustomers = () => {
    const selectedCustomers = customers.filter((customer) => selectedCustomerIds.includes(customer.id));
    const csvRows = [["id", "organization", "email", "plan", "credits", "status"], ...selectedCustomers.map((customer) => [customer.id, customer.org, customer.email, customer.plan, customer.credits, customer.status])];
    const csvBlob = new Blob([csvRows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const downloadLink = Object.assign(document.createElement("a"), { href: URL.createObjectURL(csvBlob), download: "customers.csv" });
    downloadLink.click();
    URL.revokeObjectURL(downloadLink.href);
    recordAuditEvent("Exported customers", `${selectedCustomers.length} accounts`);
  };

  const addCustomer = () => {
    if (!newCustomerForm.org.trim() || !/^\S+@\S+\.\S+$/.test(newCustomerForm.email)) return toast.error("Add an organization name and a valid email");
    const newCustomer = {
      id: `cus${Date.now()}`, org: newCustomerForm.org.trim(), contact: newCustomerForm.contact.trim() || "Not set", email: newCustomerForm.email.trim(),
      plan: newCustomerForm.plan, credits: Number(newCustomerForm.credits) || 0, sent30: 0, status: "active", joined: new Date().toISOString(),
    };
    setCustomers((current) => [newCustomer, ...current]);
    recordAuditEvent("Created customer", newCustomer.org);
    toast.success(`${newCustomer.org} created. An invitation was sent to ${newCustomer.email} (demo)`);
    setIsAddingCustomer(false);
    setNewCustomerForm({ org: "", contact: "", email: "", plan: "Silver", credits: "1000" });
  };

  const columns = [
    { key: "select", sortable: false, header: (
      <input type="checkbox" aria-label="Select all customers on this view" checked={areAllVisibleSelected} onChange={toggleAllVisible} className="h-4 w-4 rounded border-line-strong accent-brand-600" />
    ), render: (r) => (
      <input type="checkbox" aria-label={`Select ${r.org}`} checked={selectedCustomerIds.includes(r.id)} onClick={(event) => event.stopPropagation()} onChange={() => toggleCustomerSelection(r.id)} className="h-4 w-4 rounded border-line-strong accent-brand-600" />
    ) },
    { key: "org", header: "Organization", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-[12.5px] text-navy-500">{r.email}</p></div> },
    { key: "plan", header: "Plan", render: (r) => <Badge tone="navy">{r.plan}</Badge> },
    { key: "credits", header: "Credits", align: "right", render: (r) => <span className="tabular">{fmtInt(r.credits)}</span> },
    { key: "sent30", header: "Sent, 30 days", align: "right", render: (r) => <span className="tabular">{fmtInt(r.sent30)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "joined", header: "Joined", render: (r) => <span className="text-navy-600">{fmtDate(r.joined)}</span> },
  ];

  return (
    <>
      <PageHeader title="Customers" subtitle="Every organization on the platform. Select several to act on them together."
        actions={<Button icon={Plus} onClick={() => setIsAddingCustomer(true)}>Add customer</Button>} />
      {DEMO}
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Total" value={fmtInt(ADMIN_STATS.customers)} icon={Building2} tone="brand" />
        <StatCard label="Active" value={fmtInt(ADMIN_STATS.active)} icon={CheckCircle2} tone="green" />
        <StatCard label="Suspended" value={fmtInt(customers.filter((c) => c.status === "suspended").length)} icon={Ban} tone="red" />
        <StatCard label="Pending" value={fmtInt(customers.filter((c) => c.status === "pending").length)} icon={Clock} tone="amber" />
      </StatGroup>
      {selectedCustomerIds.length > 0 && (
        <div className="nb-pop-in mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-night px-4 py-2.5 text-sm text-white shadow-lift">
          <span><strong className="font-semibold">{selectedCustomerIds.length}</strong> selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="night" icon={Download} onClick={exportSelectedCustomers}>Export CSV</Button>
            <Button size="sm" variant="night" icon={Check} onClick={() => setStatusForSelected("active")}>Reactivate</Button>
            <Button size="sm" variant="danger" icon={Ban} onClick={() => setStatusForSelected("suspended")}>Suspend</Button>
            <button onClick={() => setSelectedCustomerIds([])} className="px-2 text-[13px] text-white/60 transition hover:text-white">Clear</button>
          </div>
        </div>
      )}
      <DataTable key={statusFilter} columns={columns} rows={visibleCustomers} pageSize={10} searchKeys={["org", "email", "plan", "status"]} onRowClick={(r) => navigate(`/admin/customers/${r.id}`)} emptyIcon={Users2}
        toolbar={<Tabs tabs={statusFilterTabs(customers, ["active", "pending", "suspended"])} value={statusFilter} onChange={setStatusFilter} />} />

      <Modal open={isAddingCustomer} onClose={() => setIsAddingCustomer(false)} title="Add a customer" subtitle="They get an email invitation to set their password."
        footer={<><Button variant="outline" onClick={() => setIsAddingCustomer(false)}>Cancel</Button><Button icon={Mail} onClick={addCustomer}>Create and invite</Button></>}>
        <div className="space-y-4">
          <Field label="Organization name" required><Input value={newCustomerForm.org} onChange={(event) => setNewCustomerForm({ ...newCustomerForm, org: event.target.value })} placeholder="Accra Logistics Ltd" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact name"><Input value={newCustomerForm.contact} onChange={(event) => setNewCustomerForm({ ...newCustomerForm, contact: event.target.value })} /></Field>
            <Field label="Contact email" required><Input type="email" value={newCustomerForm.email} onChange={(event) => setNewCustomerForm({ ...newCustomerForm, email: event.target.value })} /></Field>
            <Field label="Plan"><Select value={newCustomerForm.plan} onChange={(event) => setNewCustomerForm({ ...newCustomerForm, plan: event.target.value })}>{CUSTOMER_PLANS.map((planName) => <option key={planName}>{planName}</option>)}</Select></Field>
            <Field label="Starting credits"><Input type="number" min="0" value={newCustomerForm.credits} onChange={(event) => setNewCustomerForm({ ...newCustomerForm, credits: event.target.value })} /></Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

const CUSTOMER_PLANS = ["Bronze", "Silver", "Gold", "Platinum", "Business"];

function CustomerControlRow({ title, description, children }) {
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0"><p className="text-sm font-medium text-navy-900">{title}</p><p className="mt-0.5 text-[13px] text-navy-500">{description}</p></div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </li>
  );
}

export function AdminCustomerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { recordAuditEvent, startImpersonation, sessionAuditEvents } = usePlatformControls();
  const initialCustomer = ADMIN_CUSTOMERS.find((x) => x.id === id) || ADMIN_CUSTOMERS[0];
  const [customer, setCustomer] = useState(initialCustomer);
  const [activeTab, setActiveTab] = useState("overview");
  const [isAdjustingCredits, setIsAdjustingCredits] = useState(false);
  const [isChangingPlan, setIsChangingPlan] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(initialCustomer.plan);
  const [isEditingLimits, setIsEditingLimits] = useState(false);
  const [sendingLimits, setSendingLimits] = useState({ dailyMessages: "50000", messagesPerSecond: "20", allowInternational: false, allowApi: true });
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [customerApiKeys, setCustomerApiKeys] = useState(API_KEYS);
  const isSuspended = customer.status === "suspended";
  const customerAuditEvents = [...sessionAuditEvents.filter((auditEvent) => auditEvent.target === customer.id || auditEvent.target === customer.org), ...AUDIT_LOGS.slice(0, 6)];

  const viewAsCustomer = () => { startImpersonation(customer); navigate("/app"); };
  const toggleSuspension = () => {
    const newStatus = isSuspended ? "active" : "suspended";
    setCustomer((current) => ({ ...current, status: newStatus }));
    recordAuditEvent(isSuspended ? "Reactivated customer" : "Suspended customer", customer.org);
    toast.success(isSuspended ? `${customer.org} reactivated (demo)` : `${customer.org} suspended. Their messages and API calls are blocked (demo)`);
  };
  const changePlan = () => {
    setCustomer((current) => ({ ...current, plan: selectedPlan }));
    recordAuditEvent("Changed plan", `${customer.org}: ${selectedPlan}`);
    toast.success(`Plan changed to ${selectedPlan} (demo)`);
    setIsChangingPlan(false);
  };
  const saveLimits = () => {
    recordAuditEvent("Changed sending limits", customer.org);
    toast.success("Sending limits saved (demo)");
    setIsEditingLimits(false);
  };
  const deleteCustomer = () => {
    recordAuditEvent("Deleted customer", customer.org);
    toast.success(`${customer.org} deleted (demo)`);
    navigate("/admin/customers");
  };
  const CONFIRMATIONS = {
    suspend: { title: isSuspended ? "Reactivate this customer?" : "Suspend this customer?", message: isSuspended ? `${customer.org} will be able to sign in and send again.` : `${customer.org} can't sign in, send messages or use the API until you reactivate them. Scheduled campaigns are held.`, confirmLabel: isSuspended ? "Reactivate" : "Suspend", danger: !isSuspended, onConfirm: toggleSuspension },
    resetPassword: { title: "Send a password reset?", message: `${customer.contact} gets an email to choose a new password. Their current sessions end.`, confirmLabel: "Send reset email", onConfirm: () => { recordAuditEvent("Sent password reset", customer.org); toast.success("Password reset email sent (demo)"); } },
    signOut: { title: "Sign out all their users?", message: `Every person at ${customer.org} is signed out now and must sign in again.`, confirmLabel: "Sign everyone out", danger: true, onConfirm: () => { recordAuditEvent("Signed out customer users", customer.org); toast.success("All users signed out (demo)"); } },
    requireTwoFactor: { title: "Require two-factor sign-in?", message: `Everyone at ${customer.org} must set up an authenticator app at their next sign-in.`, confirmLabel: "Require it", onConfirm: () => { recordAuditEvent("Required two-factor sign-in", customer.org); toast.success("Two-factor sign-in required (demo)"); } },
  };

  const apiKeyColumns = [
    { key: "name", header: "Key", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="font-mono text-xs text-navy-500">{r.masked}</p></div> },
    { key: "scope", header: "Scope", render: (r) => <Badge tone="navy">{r.scope}</Badge> },
    { key: "lastUsed", header: "Last used", render: (r) => <span className="text-navy-600">{r.lastUsed ? relTime(r.lastUsed) : "Never"}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.status === "active" && (
      <Button size="sm" variant="ghost" icon={Ban} onClick={() => { setCustomerApiKeys((current) => current.map((key) => key.id === r.id ? { ...key, status: "revoked" } : key)); recordAuditEvent("Revoked API key", `${customer.org}: ${r.masked}`); toast.success("Key revoked (demo)"); }}>Revoke</Button>
    ) },
  ];
  const senderColumns = [
    { key: "name", header: "Sender ID", render: (r) => <span className="font-mono font-semibold text-navy-900">{r.name}</span> },
    { key: "purpose", header: "Purpose", render: (r) => <span className="text-navy-700">{r.purpose}</span> },
    { key: "messages", header: "Messages", align: "right", render: (r) => <span className="tabular">{fmtInt(r.messages)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
  ];
  const billingColumns = [
    { key: "id", header: "Reference", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.id}</span> },
    { key: "package", header: "Package", render: (r) => <span className="font-medium text-navy-900">{r.package}</span> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className="font-semibold text-navy-900 tabular">{fmtGhs(r.amount)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "date", header: "Date", render: (r) => <span className="text-navy-600">{fmtDate(r.date)}</span> },
  ];

  return (
    <>
      <Link to="/admin/customers" className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-navy-500 transition hover:text-navy-900"><ArrowLeft size={14} /> All customers</Link>
      <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-night font-display text-lg font-semibold text-gold-300">
            {customer.org.split(" ").slice(0, 2).map((word) => word[0]).join("")}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[26px] font-semibold leading-tight tracking-display text-navy-900">{customer.org}</h1>
              <Badge status={customer.status} />
            </div>
            <p className="mt-1 text-[14px] text-navy-500">{customer.email} <span className="text-navy-300">/</span> <span className="font-mono text-[12.5px]">{customer.id}</span></p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={Eye} onClick={viewAsCustomer}>View as customer</Button>
          <Button variant="outline" icon={Wallet} onClick={() => setIsAdjustingCredits(true)}>Adjust credits</Button>
          {isSuspended
            ? <Button icon={Play} onClick={() => setPendingConfirmation("suspend")}>Reactivate</Button>
            : <Button variant="outline" icon={Ban} className="text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => setPendingConfirmation("suspend")}>Suspend</Button>}
        </div>
      </div>
      {DEMO}
      <StatGroup columns={4}>
        <StatCard label="Plan" value={customer.plan} icon={BadgeCheck} tone="brand" />
        <StatCard label="Credits" value={fmtInt(customer.credits)} icon={Wallet} tone="navy" />
        <StatCard label="Sent, 30 days" value={fmtInt(customer.sent30)} icon={Activity} tone="green" />
        <StatCard label="Joined" value={fmtDate(customer.joined)} icon={Clock} tone="navy" />
      </StatGroup>

      <Tabs className="mb-5 mt-7" value={activeTab} onChange={setActiveTab} tabs={[
        { id: "overview", label: "Overview" }, { id: "controls", label: "Controls" }, { id: "senders", label: "Sender IDs", count: SENDER_IDS.length },
        { id: "keys", label: "API keys", count: customerApiKeys.length }, { id: "billing", label: "Billing" }, { id: "activity", label: "Activity" },
      ]} />

      {activeTab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Usage" subtitle="Messages over the last six months" />
            <CardBody><Bars data={ADMIN_REVENUE.map((m) => ({ label: m.label, sent: Math.round(m.revenue / 8) }))} series={[{ key: "sent", name: "Messages", color: COLORS.brand }]} /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Account details" />
            <dl className="divide-y divide-line-soft border-t border-line text-sm">
              {[["Contact", customer.contact], ["Email", customer.email], ["Joined", fmtDate(customer.joined)], ["Plan", customer.plan], ["Credit balance", fmtInt(customer.credits)], ["Daily limit", `${fmtInt(Number(sendingLimits.dailyMessages))} messages`]].map(([detailLabel, detailValue]) => (
                <div key={detailLabel} className="flex justify-between gap-4 px-5 py-3"><dt className="text-navy-500">{detailLabel}</dt><dd className="truncate font-medium text-navy-900">{detailValue}</dd></div>
              ))}
            </dl>
          </Card>
        </div>
      )}

      {activeTab === "controls" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Account" subtitle="Plan, limits and access" />
            <ul className="divide-y divide-line-soft border-t border-line">
              <CustomerControlRow title="Plan" description={`Currently ${customer.plan}. Takes effect immediately.`}><Button size="sm" variant="outline" onClick={() => setIsChangingPlan(true)}>Change plan</Button></CustomerControlRow>
              <CustomerControlRow title="Sending limits" description={`${fmtInt(Number(sendingLimits.dailyMessages))} a day, ${sendingLimits.messagesPerSecond} per second.`}><Button size="sm" variant="outline" icon={Gauge} onClick={() => setIsEditingLimits(true)}>Edit limits</Button></CustomerControlRow>
              <CustomerControlRow title="API access" description="Turn off to block every API key for this customer.">
                <Toggle checked={sendingLimits.allowApi} onChange={(isEnabled) => { setSendingLimits((current) => ({ ...current, allowApi: isEnabled })); recordAuditEvent(isEnabled ? "Enabled API access" : "Disabled API access", customer.org); }} label="API access" />
              </CustomerControlRow>
              <CustomerControlRow title="International sending" description="Allow messages to numbers outside Ghana.">
                <Toggle checked={sendingLimits.allowInternational} onChange={(isEnabled) => { setSendingLimits((current) => ({ ...current, allowInternational: isEnabled })); recordAuditEvent(isEnabled ? "Allowed international sending" : "Blocked international sending", customer.org); }} label="International sending" />
              </CustomerControlRow>
            </ul>
          </Card>
          <Card>
            <CardHeader title="Sign-in and safety" subtitle="Act on behalf of this customer's users" />
            <ul className="divide-y divide-line-soft border-t border-line">
              <CustomerControlRow title="View as customer" description="Open their app exactly as they see it. Recorded in the audit log."><Button size="sm" variant="outline" icon={Eye} onClick={viewAsCustomer}>Open</Button></CustomerControlRow>
              <CustomerControlRow title="Password reset" description="Email the account owner a reset link."><Button size="sm" variant="outline" icon={KeyRound} onClick={() => setPendingConfirmation("resetPassword")}>Send</Button></CustomerControlRow>
              <CustomerControlRow title="Two-factor sign-in" description="Make it mandatory for everyone at this customer."><Button size="sm" variant="outline" icon={Lock} onClick={() => setPendingConfirmation("requireTwoFactor")}>Require</Button></CustomerControlRow>
              <CustomerControlRow title="Sign out all users" description="End every active session immediately."><Button size="sm" variant="outline" icon={RotateCcw} onClick={() => setPendingConfirmation("signOut")}>Sign out</Button></CustomerControlRow>
            </ul>
          </Card>
          <Card className="border-red-200 lg:col-span-2">
            <ul>
              <CustomerControlRow title={isSuspended ? "Reactivate account" : "Suspend account"} description={isSuspended ? "Restore sign-in, sending and API access." : "Block sign-in, sending and API access. Data is kept."}>
                <Button size="sm" variant={isSuspended ? "primary" : "outline"} icon={isSuspended ? Play : Ban} className={isSuspended ? undefined : "text-red-700 hover:border-red-200 hover:bg-red-50"} onClick={() => setPendingConfirmation("suspend")}>{isSuspended ? "Reactivate" : "Suspend"}</Button>
              </CustomerControlRow>
              <li className="border-t border-red-100">
                <CustomerControlRow title="Delete account" description="Permanently removes the customer, contacts, messages and keys. This can't be undone.">
                  <Button size="sm" variant="danger" icon={Trash2} onClick={() => setIsDeleting(true)}>Delete</Button>
                </CustomerControlRow>
              </li>
            </ul>
          </Card>
        </div>
      )}

      {activeTab === "senders" && <DataTable columns={senderColumns} rows={SENDER_IDS} searchable={false} emptyIcon={BadgeCheck} />}
      {activeTab === "keys" && <DataTable columns={apiKeyColumns} rows={customerApiKeys} searchable={false} emptyIcon={KeyRound} />}
      {activeTab === "billing" && <DataTable columns={billingColumns} rows={TRANSACTIONS.slice(0, 8)} searchable={false} emptyIcon={Receipt} />}
      {activeTab === "activity" && (
        <Card>
          <ul className="divide-y divide-line-soft">
            {customerAuditEvents.map((auditEvent) => (
              <li key={auditEvent.id} className="flex items-start gap-3 px-5 py-3 text-sm">
                <span className={cn("mt-2 h-1.5 w-1.5 shrink-0 rounded-full", auditEvent.isFromThisSession ? "bg-brand-600" : "bg-gold-400")} />
                <div className="min-w-0 flex-1"><p className="font-medium text-navy-900">{auditEvent.action}</p><p className="truncate font-mono text-[12px] text-navy-500">{auditEvent.actor}</p></div>
                <span className="shrink-0 text-[12.5px] text-navy-500">{relTime(auditEvent.time)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <CreditAdjustModal customer={isAdjustingCredits ? customer : null} onClose={() => setIsAdjustingCredits(false)} />
      {pendingConfirmation && (
        <Confirm open onClose={() => setPendingConfirmation(null)} {...CONFIRMATIONS[pendingConfirmation]} />
      )}
      <Modal open={isChangingPlan} onClose={() => setIsChangingPlan(false)} title="Change plan" subtitle={customer.org}
        footer={<><Button variant="outline" onClick={() => setIsChangingPlan(false)}>Cancel</Button><Button onClick={changePlan}>Change plan</Button></>}>
        <div className="grid gap-2 sm:grid-cols-2">
          {CUSTOMER_PLANS.map((planName) => (
            <button key={planName} onClick={() => setSelectedPlan(planName)} aria-pressed={selectedPlan === planName}
              className={cn("rounded-xl border px-4 py-3 text-left text-sm font-medium transition", selectedPlan === planName ? "border-brand-600 text-navy-900 ring-1 ring-brand-600" : "border-line text-navy-700 hover:border-line-strong")}>
              {planName}{planName === customer.plan && <span className="ml-2 text-[12px] font-normal text-navy-500">Current</span>}
            </button>
          ))}
        </div>
      </Modal>
      <Modal open={isEditingLimits} onClose={() => setIsEditingLimits(false)} title="Sending limits" subtitle={customer.org}
        footer={<><Button variant="outline" onClick={() => setIsEditingLimits(false)}>Cancel</Button><Button icon={Save} onClick={saveLimits}>Save limits</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Messages per day" hint="Sends above this are queued until midnight."><Input type="number" min="0" value={sendingLimits.dailyMessages} onChange={(event) => setSendingLimits({ ...sendingLimits, dailyMessages: event.target.value })} /></Field>
          <Field label="Messages per second" hint="Smooths out large campaigns."><Input type="number" min="1" value={sendingLimits.messagesPerSecond} onChange={(event) => setSendingLimits({ ...sendingLimits, messagesPerSecond: event.target.value })} /></Field>
        </div>
      </Modal>
      <Modal open={isDeleting} onClose={() => { setIsDeleting(false); setDeleteConfirmationText(""); }} title="Delete this customer?" subtitle="This can't be undone."
        footer={<><Button variant="outline" onClick={() => { setIsDeleting(false); setDeleteConfirmationText(""); }}>Cancel</Button><Button variant="danger" icon={Trash2} disabled={deleteConfirmationText !== customer.org} onClick={deleteCustomer}>Delete permanently</Button></>}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-navy-700">This removes {customer.org}, their contacts, message history, sender IDs and API keys. Unused credits are not refunded automatically.</p>
          <Field label={<>Type <span className="font-semibold">{customer.org}</span> to confirm</>}><Input value={deleteConfirmationText} onChange={(event) => setDeleteConfirmationText(event.target.value)} autoComplete="off" /></Field>
        </div>
      </Modal>
    </>
  );
}

const NETWORK_COST_PER_SMS = { mtn: 0.012, telecel: 0.013, airteltigo: 0.014, other: 0.018 };

export function AdminPricing() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [pkgs, setPkgs] = useState(PACKAGES);
  const update = (i, field, v) => setPkgs((p) => p.map((x, idx) => idx === i ? { ...x, [field]: Number(v) } : x));
  return (
    <>
      <PageHeader title="SMS pricing" subtitle="Manage credit packages and per-SMS rates."
        actions={<Button icon={Save} onClick={() => { recordAuditEvent("Adjusted pricing", "Credit packages"); toast.success("Pricing saved (demo)"); }}>Save pricing</Button>} />
      {DEMO}
      <Card className="overflow-hidden">
        <div className="nb-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-line bg-surface-muted/70 text-[12.5px] font-medium text-navy-500">
              <th className="px-5 py-2.5 font-medium">Package</th><th className="px-5 py-2.5 font-medium">Credits</th><th className="px-5 py-2.5 font-medium">Price (GHS)</th><th className="px-5 py-2.5 font-medium">Per SMS</th><th className="px-5 py-2.5 font-medium">Status</th>
            </tr></thead>
            <tbody>
              {pkgs.map((p, i) => (
                <tr key={p.name} className="border-b border-line-soft last:border-0">
                  <td className="px-5 py-3 font-semibold text-navy-900">{p.name}</td>
                  <td className="px-5 py-3"><Input className="w-28" type="number" value={p.units} onChange={(e) => update(i, "units", e.target.value)} /></td>
                  <td className="px-5 py-3"><Input className="w-28" type="number" value={p.price} onChange={(e) => update(i, "price", e.target.value)} /></td>
                  <td className="px-5 py-3 font-medium text-navy-900 tabular">{fmtGhs(p.price / p.units)}</td>
                  <td className="px-5 py-3"><Badge tone="green">Active</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="mt-6">
        <CardHeader title="Network costs" subtitle="What each network charges us per SMS, against the lowest package rate" />
        <div className="nb-scroll overflow-x-auto border-t border-line">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-line bg-surface-muted/70 text-[12.5px] text-navy-500">
              <th className="px-5 py-2.5 font-medium">Network</th><th className="px-5 py-2.5 font-medium">Share of traffic</th><th className="px-5 py-2.5 text-right font-medium">Cost per SMS</th><th className="px-5 py-2.5 text-right font-medium">Margin</th>
            </tr></thead>
            <tbody>
              {NETWORK_SPLIT.map((network) => {
                const networkCostPerSms = NETWORK_COST_PER_SMS[network.id];
                const lowestPackageRate = Math.min(...pkgs.map((pricePackage) => pricePackage.price / pricePackage.units));
                const marginPercent = ((lowestPackageRate - networkCostPerSms) / lowestPackageRate) * 100;
                return (
                  <tr key={network.id} className="border-b border-line-soft last:border-0">
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-navy-900">{network.name}</td>
                    <td className="px-5 py-3"><div className="flex items-center gap-3"><Progress value={network.share} className="w-28" /><span className="text-navy-600 tabular">{network.share}%</span></div></td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-navy-800 tabular">{fmtGhs(networkCostPerSms)}</td>
                    <td className={cn("whitespace-nowrap px-5 py-3 text-right font-semibold tabular", marginPercent < 20 ? "text-amber-700" : "text-emerald-700")}>{fmtPct(marginPercent)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

const LOW_BALANCE_THRESHOLD = 50000;

export function AdminCredits() {
  const [customerBeingAdjusted, setCustomerBeingAdjusted] = useState(null);
  const [balanceFilter, setBalanceFilter] = useState("all");
  const lowBalanceCustomers = ADMIN_CUSTOMERS.filter((customer) => customer.credits < LOW_BALANCE_THRESHOLD);
  const outstandingCredits = ADMIN_CUSTOMERS.reduce((total, customer) => total + customer.credits, 0);
  const visibleCustomers = balanceFilter === "low" ? lowBalanceCustomers : ADMIN_CUSTOMERS;
  const columns = [
    { key: "org", header: "Customer", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-[12.5px] text-navy-500">{r.plan} plan</p></div> },
    { key: "credits", header: "Balance", align: "right", render: (r) => (
      <span className={cn("inline-flex items-center gap-2 font-semibold tabular", r.credits < LOW_BALANCE_THRESHOLD ? "text-amber-700" : "text-navy-900")}>
        {r.credits < LOW_BALANCE_THRESHOLD && <AlertTriangle size={13} />}{fmtInt(r.credits)}
      </span>
    ) },
    { key: "sent30", header: "Used, 30 days", align: "right", render: (r) => <span className="text-navy-600 tabular">{fmtInt(r.sent30)}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => (
      <Button size="sm" variant="outline" icon={Wallet} onClick={(event) => { event.stopPropagation(); setCustomerBeingAdjusted(r); }}>Adjust</Button>
    ) },
  ];
  return (
    <>
      <PageHeader title="Credits" subtitle="Customer credit balances and manual adjustments." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Credits outstanding" value={fmtInt(outstandingCredits)} icon={Wallet} tone="brand" />
        <StatCard label="Below 50,000 credits" value={lowBalanceCustomers.length} icon={AlertTriangle} tone="amber" />
        <StatCard label="Average balance" value={fmtInt(Math.round(outstandingCredits / ADMIN_CUSTOMERS.length))} icon={TrendingUp} tone="navy" />
      </StatGroup>
      <DataTable key={balanceFilter} columns={columns} rows={visibleCustomers} pageSize={10} searchKeys={["org", "plan"]} emptyIcon={Wallet}
        toolbar={<Tabs tabs={[{ id: "all", label: "All", count: ADMIN_CUSTOMERS.length }, { id: "low", label: "Low balance", count: lowBalanceCustomers.length }]} value={balanceFilter} onChange={setBalanceFilter} />} />
      <CreditAdjustModal customer={customerBeingAdjusted} onClose={() => setCustomerBeingAdjusted(null)} />
    </>
  );
}

export function AdminSenders() {
  const toast = useToast();
  const [items, setItems] = useState(SENDER_IDS.map((s) => ({ ...s, org: "Horizon Retail Group" })));
  const { recordAuditEvent } = usePlatformControls();
  const act = (id, status) => {
    setItems((x) => x.map((s) => s.id === id ? { ...s, status } : s));
    recordAuditEvent(status === "approved" ? "Approved sender ID" : "Rejected sender ID", items.find((s) => s.id === id)?.name);
    toast.success(`Sender ID ${status} (demo)`);
  };
  const pending = items.filter((s) => s.status === "pending");
  const [statusFilter, setStatusFilter] = useState("all");
  const visibleSenders = statusFilter === "all" ? items : items.filter((senderItem) => senderItem.status === statusFilter);
  const columns = [
    { key: "name", header: "Sender ID", render: (r) => <span className="font-mono font-semibold text-navy-900">{r.name}</span> },
    { key: "org", header: "Organization" },
    { key: "purpose", header: "Purpose", render: (r) => <span className="text-navy-700">{r.purpose}</span> },
    { key: "created", header: "Requested", render: (r) => <span className="text-navy-600">{fmtDate(r.created)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.status === "pending" ? (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="subtle" icon={Check} onClick={() => act(r.id, "approved")}>Approve</Button>
        <Button size="sm" variant="ghost" icon={XCircle} onClick={() => act(r.id, "rejected")}>Reject</Button>
      </div>
    ) : null },
  ];
  return (
    <>
      <PageHeader title="Sender ID approvals" subtitle="Review and approve sender ID requests." />
      {DEMO}
      {pending.length > 0 && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm text-gold-700">
          <Clock size={16} className="shrink-0" />
          <span><strong className="font-semibold">{pending.length} sender ID{pending.length === 1 ? "" : "s"}</strong> waiting for your review. Approve or reject from the table below.</span>
        </div>
      )}
      <DataTable key={statusFilter} columns={columns} rows={visibleSenders} searchKeys={["name", "org", "status"]} emptyIcon={BadgeCheck}
        toolbar={<Tabs tabs={statusFilterTabs(items, ["pending", "approved", "rejected"])} value={statusFilter} onChange={setStatusFilter} />} />
    </>
  );
}

export function AdminCampaigns() {
  const [statusFilter, setStatusFilter] = useState("all");
  const visibleCampaigns = statusFilter === "all" ? CAMPAIGNS : CAMPAIGNS.filter((campaign) => campaign.status === statusFilter);
  const completedCampaigns = CAMPAIGNS.filter((campaign) => campaign.status === "completed");
  const averageDelivery = completedCampaigns.reduce((total, campaign) => total + campaign.deliveredPct, 0) / (completedCampaigns.length || 1);
  const columns = [
    { key: "name", header: "Campaign", render: (r) => <span className="font-medium text-navy-900">{r.name}</span> },
    { key: "sender", header: "Sender", render: (r) => <span className="font-mono text-[12px] text-navy-600">{r.sender}</span> },
    { key: "recipients", header: "Recipients", align: "right", render: (r) => <span className="tabular">{fmtInt(r.recipients)}</span> },
    { key: "deliveredPct", header: "Delivery", render: (r) => <div className="flex items-center gap-2.5"><Progress value={r.deliveredPct} tone="green" className="w-20" /><span className="w-9 text-xs text-navy-600 tabular">{r.deliveredPct}%</span></div> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "created", header: "Created", render: (r) => <span className="text-navy-600">{fmtDate(r.created)}</span> },
  ];
  return (
    <>
      <PageHeader title="Campaigns" subtitle="Platform-wide campaign activity." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Campaigns" value={CAMPAIGNS.length} icon={Megaphone} tone="brand" />
        <StatCard label="Recipients reached" value={fmtInt(CAMPAIGNS.reduce((total, campaign) => total + campaign.delivered, 0))} icon={Users2} tone="navy" />
        <StatCard label="Average delivery" value={fmtPct(averageDelivery)} icon={CheckCircle2} tone="green" />
      </StatGroup>
      <DataTable key={statusFilter} columns={columns} rows={visibleCampaigns} pageSize={10} searchKeys={["name", "sender", "status"]} emptyIcon={Megaphone}
        toolbar={<Tabs tabs={statusFilterTabs(CAMPAIGNS, ["completed", "processing", "scheduled", "draft"])} value={statusFilter} onChange={setStatusFilter} />} />
    </>
  );
}

export function AdminTransactions() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [transactions, setTransactions] = useState(TRANSACTIONS);
  const [transactionToRefund, setTransactionToRefund] = useState(null);
  const paid = transactions.filter((t) => t.status === "paid");
  const refundTransaction = () => {
    setTransactions((current) => current.map((transaction) => transaction.id === transactionToRefund.id ? { ...transaction, status: "refunded" } : transaction));
    recordAuditEvent("Refunded transaction", transactionToRefund.id);
    toast.success(`${transactionToRefund.id} refunded. The credits were removed from the customer's balance (demo)`);
  };
  const columns = [
    { key: "id", header: "Reference", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.id}</span> },
    { key: "package", header: "Package", render: (r) => <span className="font-medium text-navy-900">{r.package}</span> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className="font-semibold text-navy-900 tabular">{fmtGhs(r.amount)}</span> },
    { key: "method", header: "Method", render: (r) => <span className="text-navy-600">{r.method}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "date", header: "Date", render: (r) => <span className="text-navy-600">{fmtDate(r.date)}</span> },
    { key: "refund", header: "", sortable: false, align: "right", render: (r) => r.status === "paid" && (
      <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setTransactionToRefund(r)}>Refund</Button>
    ) },
  ];
  return (
    <>
      <PageHeader title="Transactions" subtitle="Payments and credit purchases across the platform." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Revenue in this list" value={fmtGhs(paid.reduce((a, t) => a + t.amount, 0))} icon={DollarSign} tone="brand" />
        <StatCard label="Transactions" value={transactions.length} icon={Receipt} tone="navy" />
        <StatCard label="Failed or refunded" value={transactions.filter((t) => t.status === "failed" || t.status === "refunded").length} icon={XCircle} tone="red" />
      </StatGroup>
      <DataTable columns={columns} rows={transactions} pageSize={10} searchKeys={["id", "package", "method", "status"]} emptyIcon={Receipt} />
      <Confirm danger open={!!transactionToRefund} onClose={() => setTransactionToRefund(null)} onConfirm={refundTransaction} title="Refund this payment?" confirmLabel="Refund"
        message={transactionToRefund && `${fmtGhs(transactionToRefund.amount)} goes back to the customer's ${transactionToRefund.method} account, and ${fmtInt(transactionToRefund.units)} credits are removed from their balance.`} />
    </>
  );
}

export function AdminApi() {
  return (
    <>
      <PageHeader title="API monitoring" subtitle="Platform API traffic and health." />
      {DEMO}
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Requests (24h)" value="1.9M" icon={Activity} tone="brand" trend={7} />
        <StatCard label="Success rate" value="98.1%" icon={CheckCircle2} tone="green" />
        <StatCard label="Average latency" value="176 ms" icon={Zap} tone="amber" />
        <StatCard label="5xx errors" value="482" icon={XCircle} tone="red" trend={-3} />
      </StatGroup>
      <Card>
        <CardHeader title="Recent requests" subtitle="Across all customers" />
        <div className="divide-y divide-line-soft border-t border-line font-mono text-[12.5px]">
          {API_LOGS.slice(0, 10).map((logEntry) => (
            <div key={logEntry.id} className="flex items-center gap-4 px-5 py-2.5 transition hover:bg-surface-muted/60">
              <span className={cn("w-12 font-semibold", logEntry.method === "GET" ? "text-navy-500" : "text-brand-700")}>{logEntry.method}</span>
              <span className="flex-1 truncate text-navy-800">{logEntry.endpoint}</span>
              <span className={cn("inline-flex items-center gap-1.5", logEntry.status < 300 ? "text-emerald-700" : "text-red-700")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", logEntry.status < 300 ? "bg-emerald-500" : "bg-red-500")} />{logEntry.status}
              </span>
              <span className="w-16 text-right text-navy-500">{logEntry.ms} ms</span>
              <span className="hidden w-20 text-right font-sans text-navy-400 sm:block">{relTime(logEntry.time)}</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

const PLATFORM_TOGGLES = [
  ["maintenance", "Maintenance mode", "Customers see a maintenance page and can't sign in"],
  ["newSignups", "Allow new sign-ups", "Anyone can create a customer account"],
  ["apiEnabled", "API access", "Customers can send through the API"],
  ["senderAutoApprove", "Auto-approve sender IDs", "Skip manual review. Not recommended"],
];

export function AdminConfig() {
  const toast = useToast();
  const [cfg, setCfg] = useState({ maintenance: false, newSignups: true, apiEnabled: true, defaultRoute: "GH-Primary", rateLimit: 60, senderAutoApprove: false });
  const { recordAuditEvent } = usePlatformControls();
  const saveConfiguration = () => { recordAuditEvent("Updated system config", "Platform"); toast.success("Configuration saved (demo)"); };
  return (
    <>
      <PageHeader title="Configuration" subtitle="Platform-wide operational settings. Changes apply to every customer." />
      {DEMO}
      <SettingsSection title="Platform" description="Switch whole features on or off for every customer." flush
        footer={<Button size="sm" onClick={saveConfiguration}>Save changes</Button>}>
        <ul className="divide-y divide-line-soft">
          {PLATFORM_TOGGLES.map(([settingKey, settingTitle, settingDescription]) => (
            <li key={settingKey} className="flex items-center justify-between gap-6 px-6 py-4">
              <div><p className="text-sm font-medium text-navy-900">{settingTitle}</p><p className="mt-0.5 text-[13px] text-navy-500">{settingDescription}</p></div>
              <Toggle checked={cfg[settingKey]} onChange={(isEnabled) => setCfg((current) => ({ ...current, [settingKey]: isEnabled }))} label={settingTitle} />
            </li>
          ))}
        </ul>
      </SettingsSection>
      <SettingsSection title="Routing and limits" description="Which route messages take by default, and how fast customers can call the API."
        footer={<Button size="sm" onClick={saveConfiguration}>Save changes</Button>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default SMS route"><Select value={cfg.defaultRoute} onChange={(event) => setCfg((current) => ({ ...current, defaultRoute: event.target.value }))}>{["GH-Primary", "GH-Failover", "International"].map((routeName) => <option key={routeName}>{routeName}</option>)}</Select></Field>
          <Field label="API rate limit" hint="Requests per minute, per customer."><Input type="number" value={cfg.rateLimit} onChange={(event) => setCfg((current) => ({ ...current, rateLimit: event.target.value }))} /></Field>
        </div>
        <p className="mt-5 flex items-start gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-[13px] text-navy-600"><Server size={14} className="mt-0.5 shrink-0 text-navy-400" /> Changes apply to all customers on the next request cycle.</p>
      </SettingsSection>
    </>
  );
}

export function AdminUsers() {
  const toast = useToast();
  const [users, setUsers] = useState(ADMIN_USERS);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "Support Lead" });
  const add = () => {
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email)) return toast.error("Enter a name and valid email");
    setUsers((u) => [...u, { id: `u${Date.now()}`, status: "active", lastActive: new Date().toISOString(), ...form }]);
    toast.success("Admin user added (demo)"); setOpen(false); setForm({ name: "", email: "", role: "Support Lead" });
  };
  const columns = [
    { key: "name", header: "Name", render: (r) => (
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-night font-display text-[11px] font-semibold text-gold-300">{r.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</span>
        <div><p className="font-medium text-navy-900">{r.name}</p><p className="text-[12.5px] text-navy-500">{r.email}</p></div>
      </div>
    ) },
    { key: "role", header: "Role", render: (r) => <span className="text-navy-700">{r.role}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "lastActive", header: "Last active", render: (r) => <span className="text-navy-600">{r.lastActive ? relTime(r.lastActive) : "Never"}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => <Button size="sm" variant="ghost" aria-label={r.status === "active" ? `Suspend ${r.name}` : `Reactivate ${r.name}`} icon={Ban} onClick={() => { setUsers((u) => u.map((x) => x.id === r.id ? { ...x, status: x.status === "active" ? "suspended" : "active" } : x)); toast.info("Status changed (demo)"); }} /> },
  ];
  return (
    <>
      <PageHeader title="Admin users" subtitle="Manage administrator accounts and roles."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>Add admin</Button>} />
      {DEMO}
      <DataTable columns={columns} rows={users} searchable={false} emptyIcon={UserCog} />
      <Modal open={open} onClose={() => setOpen(false)} title="Add admin user"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={add}>Add user</Button></>}>
        <div className="space-y-4">
          <Field label="Full name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Email" required><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Role"><Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{["Super Admin", "Support Lead", "Billing Admin", "Compliance"].map((r) => <option key={r}>{r}</option>)}</Select></Field>
        </div>
      </Modal>
    </>
  );
}

export function AdminAudit() {
  const { sessionAuditEvents } = usePlatformControls();
  const [actorFilter, setActorFilter] = useState("all");
  const allAuditEntries = [...sessionAuditEvents, ...AUDIT_LOGS];
  const systemEntries = allAuditEntries.filter((auditEntry) => auditEntry.actor === "system");
  const visibleEntries = actorFilter === "all" ? allAuditEntries : actorFilter === "system" ? systemEntries : allAuditEntries.filter((auditEntry) => auditEntry.actor !== "system");
  const columns = [
    { key: "actor", header: "Actor", render: (r) => <span className="font-mono text-xs text-navy-800">{r.actor}</span> },
    { key: "action", header: "Action", render: (r) => <span className="inline-flex items-center gap-2 font-medium text-navy-900">{r.action}{r.isFromThisSession && <Badge tone="blue" dot={false}>This session</Badge>}</span> },
    { key: "target", header: "Target", render: (r) => <span className="font-mono text-xs text-navy-700">{r.target}</span> },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-xs text-navy-600">{r.ip}</span> },
    { key: "time", header: "Time", render: (r) => <span className="text-navy-600" title={fmtDateTime(r.time)}>{relTime(r.time)}</span> },
  ];
  return (
    <>
      <PageHeader title="Audit log" subtitle="A record of administrative actions." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Events, last 48 hours" value={allAuditEntries.length} icon={ShieldAlert} tone="brand" />
        <StatCard label="By administrators" value={allAuditEntries.length - systemEntries.length} icon={UserCog} tone="navy" />
        <StatCard label="Automatic" value={systemEntries.length} icon={Server} tone="navy" />
      </StatGroup>
      <DataTable key={actorFilter} columns={columns} rows={visibleEntries} pageSize={12} searchKeys={["actor", "action", "target", "ip"]} emptyIcon={ShieldAlert}
        toolbar={<Tabs tabs={[{ id: "all", label: "All", count: allAuditEntries.length }, { id: "people", label: "Administrators", count: allAuditEntries.length - systemEntries.length }, { id: "system", label: "System", count: systemEntries.length }]} value={actorFilter} onChange={setActorFilter} />} />
    </>
  );
}
