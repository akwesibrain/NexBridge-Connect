import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Users2, DollarSign, Wallet, BadgeCheck, Megaphone, Receipt, Activity, SlidersHorizontal,
  UserCog, ShieldAlert, Building2, TrendingUp, AlertTriangle, CheckCircle2, XCircle, Clock,
  ArrowLeft, Plus, Save, Ban, Check, Server, Zap, ChevronRight, LifeBuoy,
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
import { Bars, AreaTrend, Donut } from "../../components/charts/Charts";
import DeltaFlow from "../../components/DeltaFlow";
import Tabs from "../../components/ui/Tabs";
import SettingsSection from "../../components/ui/SettingsSection";
import { fmtInt, fmtGhs, fmtDate, fmtDateTime, relTime, fmtPct } from "../../lib/format";
import {
  ADMIN_STATS, ADMIN_CUSTOMERS, ADMIN_REVENUE, AUDIT_LOGS, ADMIN_USERS, SENDER_IDS,
  CAMPAIGNS, TRANSACTIONS, PACKAGES, API_LOGS, COLORS, NETWORK_SPLIT,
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

export function AdminOverview() {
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
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-navy-700 shadow-card">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            All systems operational
            <span className="text-navy-400">Updated just now</span>
          </span>
        } />
      {DEMO}

      <PlatformPulse />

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
  const [adjustmentType, setAdjustmentType] = useState("add");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const parsedAmount = Number(adjustmentAmount) || 0;
  const balanceAfterAdjustment = customer ? customer.credits + (adjustmentType === "add" ? parsedAmount : -parsedAmount) : 0;

  const applyAdjustment = () => {
    if (parsedAmount <= 0) return toast.error("Enter an amount greater than zero");
    if (!adjustmentReason.trim()) return toast.error("Add a reason for the audit log");
    if (balanceAfterAdjustment < 0) return toast.error("The balance can't go below zero");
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
  const [statusFilter, setStatusFilter] = useState("all");
  const visibleCustomers = statusFilter === "all" ? ADMIN_CUSTOMERS : ADMIN_CUSTOMERS.filter((customer) => customer.status === statusFilter);
  const columns = [
    { key: "org", header: "Organization", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-[12.5px] text-navy-500">{r.email}</p></div> },
    { key: "plan", header: "Plan", render: (r) => <Badge tone="navy">{r.plan}</Badge> },
    { key: "credits", header: "Credits", align: "right", render: (r) => <span className="tabular">{fmtInt(r.credits)}</span> },
    { key: "sent30", header: "Sent, 30 days", align: "right", render: (r) => <span className="tabular">{fmtInt(r.sent30)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "joined", header: "Joined", render: (r) => <span className="text-navy-600">{fmtDate(r.joined)}</span> },
  ];
  return (
    <>
      <PageHeader title="Customers" subtitle="All organizations using the platform." />
      {DEMO}
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Total" value={fmtInt(ADMIN_STATS.customers)} icon={Building2} tone="brand" />
        <StatCard label="Active" value={fmtInt(ADMIN_STATS.active)} icon={CheckCircle2} tone="green" />
        <StatCard label="Suspended" value={fmtInt(ADMIN_CUSTOMERS.filter((c) => c.status === "suspended").length)} icon={Ban} tone="red" />
        <StatCard label="Pending" value={fmtInt(ADMIN_CUSTOMERS.filter((c) => c.status === "pending").length)} icon={Clock} tone="amber" />
      </StatGroup>
      <DataTable key={statusFilter} columns={columns} rows={visibleCustomers} pageSize={10} searchKeys={["org", "email", "plan", "status"]} onRowClick={(r) => navigate(`/admin/customers/${r.id}`)} emptyIcon={Users2}
        toolbar={<Tabs tabs={statusFilterTabs(ADMIN_CUSTOMERS, ["active", "pending", "suspended"])} value={statusFilter} onChange={setStatusFilter} />} />
    </>
  );
}

export function AdminCustomerDetails() {
  const { id } = useParams();
  const toast = useToast();
  const c = ADMIN_CUSTOMERS.find((x) => x.id === id) || ADMIN_CUSTOMERS[0];
  const [isAdjustingCredits, setIsAdjustingCredits] = useState(false);
  return (
    <>
      <Link to="/admin/customers" className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-navy-500 transition hover:text-navy-900"><ArrowLeft size={14} /> All customers</Link>
      <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-night font-display text-lg font-semibold text-gold-300">
            {c.org.split(" ").slice(0, 2).map((word) => word[0]).join("")}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[26px] font-semibold leading-tight tracking-display text-navy-900">{c.org}</h1>
              <Badge status={c.status} />
            </div>
            <p className="mt-1 text-[14px] text-navy-500">{c.email} <span className="text-navy-300">/</span> <span className="font-mono text-[12.5px]">{c.id}</span></p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={Wallet} onClick={() => setIsAdjustingCredits(true)}>Adjust credits</Button>
          <Button variant="outline" icon={Ban} className="text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => toast.success("Customer suspended (demo)")}>Suspend</Button>
        </div>
      </div>
      {DEMO}
      <StatGroup columns={4}>
        <StatCard label="Plan" value={c.plan} icon={BadgeCheck} tone="brand" />
        <StatCard label="Credits" value={fmtInt(c.credits)} icon={Wallet} tone="navy" />
        <StatCard label="Sent, 30 days" value={fmtInt(c.sent30)} icon={Activity} tone="green" />
        <StatCard label="Joined" value={fmtDate(c.joined)} icon={Clock} tone="navy" />
      </StatGroup>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Usage" subtitle="Messages over the last 6 months" />
          <CardBody><Bars data={ADMIN_REVENUE.map((m) => ({ label: m.label, sent: Math.round(m.revenue / 8) }))} series={[{ key: "sent", name: "Messages", color: COLORS.brand }]} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Account details" />
          <dl className="divide-y divide-line-soft border-t border-line text-sm">
            {[["Contact", c.contact], ["Email", c.email], ["Joined", fmtDate(c.joined)], ["Plan", c.plan], ["Credit balance", fmtInt(c.credits)]].map(([detailLabel, detailValue]) => (
              <div key={detailLabel} className="flex justify-between gap-4 px-5 py-3"><dt className="text-navy-500">{detailLabel}</dt><dd className="truncate font-medium text-navy-900">{detailValue}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
      <CreditAdjustModal customer={isAdjustingCredits ? c : null} onClose={() => setIsAdjustingCredits(false)} />
    </>
  );
}

const NETWORK_COST_PER_SMS = { mtn: 0.012, telecel: 0.013, airteltigo: 0.014, other: 0.018 };

export function AdminPricing() {
  const toast = useToast();
  const [pkgs, setPkgs] = useState(PACKAGES);
  const update = (i, field, v) => setPkgs((p) => p.map((x, idx) => idx === i ? { ...x, [field]: Number(v) } : x));
  return (
    <>
      <PageHeader title="SMS pricing" subtitle="Manage credit packages and per-SMS rates."
        actions={<Button icon={Save} onClick={() => toast.success("Pricing saved (demo)")}>Save pricing</Button>} />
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
  const act = (id, status) => { setItems((x) => x.map((s) => s.id === id ? { ...s, status } : s)); toast.success(`Sender ID ${status} (demo)`); };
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
  const paid = TRANSACTIONS.filter((t) => t.status === "paid");
  const columns = [
    { key: "id", header: "Reference", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.id}</span> },
    { key: "package", header: "Package", render: (r) => <span className="font-medium text-navy-900">{r.package}</span> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className="font-semibold text-navy-900 tabular">{fmtGhs(r.amount)}</span> },
    { key: "method", header: "Method", render: (r) => <span className="text-navy-600">{r.method}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "date", header: "Date", render: (r) => <span className="text-navy-600">{fmtDate(r.date)}</span> },
  ];
  return (
    <>
      <PageHeader title="Transactions" subtitle="Payments and credit purchases across the platform." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Revenue in this list" value={fmtGhs(paid.reduce((a, t) => a + t.amount, 0))} icon={DollarSign} tone="brand" />
        <StatCard label="Transactions" value={TRANSACTIONS.length} icon={Receipt} tone="navy" />
        <StatCard label="Failed" value={TRANSACTIONS.filter((t) => t.status === "failed").length} icon={XCircle} tone="red" />
      </StatGroup>
      <DataTable columns={columns} rows={TRANSACTIONS} pageSize={10} searchKeys={["id", "package", "method", "status"]} emptyIcon={Receipt} />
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
  const saveConfiguration = () => toast.success("Configuration saved (demo)");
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
  const [actorFilter, setActorFilter] = useState("all");
  const systemEntries = AUDIT_LOGS.filter((auditEntry) => auditEntry.actor === "system");
  const visibleEntries = actorFilter === "all" ? AUDIT_LOGS : actorFilter === "system" ? systemEntries : AUDIT_LOGS.filter((auditEntry) => auditEntry.actor !== "system");
  const columns = [
    { key: "actor", header: "Actor", render: (r) => <span className="font-mono text-xs text-navy-800">{r.actor}</span> },
    { key: "action", header: "Action", render: (r) => <span className="font-medium text-navy-900">{r.action}</span> },
    { key: "target", header: "Target", render: (r) => <span className="font-mono text-xs text-navy-700">{r.target}</span> },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-xs text-navy-600">{r.ip}</span> },
    { key: "time", header: "Time", render: (r) => <span className="text-navy-600" title={fmtDateTime(r.time)}>{relTime(r.time)}</span> },
  ];
  return (
    <>
      <PageHeader title="Audit log" subtitle="A record of administrative actions." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Events, last 48 hours" value={AUDIT_LOGS.length} icon={ShieldAlert} tone="brand" />
        <StatCard label="By administrators" value={AUDIT_LOGS.length - systemEntries.length} icon={UserCog} tone="navy" />
        <StatCard label="Automatic" value={systemEntries.length} icon={Server} tone="navy" />
      </StatGroup>
      <DataTable key={actorFilter} columns={columns} rows={visibleEntries} pageSize={12} searchKeys={["actor", "action", "target", "ip"]} emptyIcon={ShieldAlert}
        toolbar={<Tabs tabs={[{ id: "all", label: "All", count: AUDIT_LOGS.length }, { id: "people", label: "Administrators", count: AUDIT_LOGS.length - systemEntries.length }, { id: "system", label: "System", count: systemEntries.length }]} value={actorFilter} onChange={setActorFilter} />} />
    </>
  );
}
