import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Users2, DollarSign, Wallet, BadgeCheck, Megaphone, Receipt, Activity, SlidersHorizontal,
  UserCog, ShieldAlert, Building2, TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, XCircle, Clock,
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
import { Bars, AreaTrend } from "../../components/charts/Charts";
import { fmtInt, fmtGhs, fmtDate, fmtDateTime, relTime, fmtPct } from "../../lib/format";
import {
  ADMIN_STATS, ADMIN_CUSTOMERS, ADMIN_REVENUE, AUDIT_LOGS, ADMIN_USERS, SENDER_IDS,
  CAMPAIGNS, TRANSACTIONS, PACKAGES, API_LOGS, COLORS,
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
const KPIS = [
  { label: "Customers", value: fmtInt(ADMIN_STATS.customers), trend: 4.2 },
  { label: "Active", value: fmtInt(ADMIN_STATS.active), trend: 2.8 },
  { label: "Messages (30d)", value: "18.4M", trend: 11 },
  { label: "Revenue (30d)", value: `GH₵${(ADMIN_STATS.revenue30 / 1000).toFixed(0)}k`, trend: 6.5 },
  { label: "Avg delivery", value: "97.6%", trend: 0.4 },
  { label: "Fail rate", value: fmtPct(ADMIN_STATS.failRate), trend: -0.6 },
];

export function AdminOverview() {
  const topCustomers = [...ADMIN_CUSTOMERS].sort((a, b) => b.sent30 - a.sent30).slice(0, 5);
  return (
    <>
      <PageHeader title="Operations overview" subtitle="Platform-wide health and activity for Nexbridge Connect."
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-navy-700 shadow-card">
            <span className="relative flex h-2 w-2"><span className="nb-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>
            All systems operational
            <span className="text-navy-400">Updated just now</span>
          </span>
        } />
      {DEMO}

      {/* Lead: what needs action + system status */}
      <div className="grid gap-6 lg:grid-cols-3">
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
            {SYSTEMS.map(([name, st]) => (
              <div key={name} className="flex items-center justify-between px-5 py-[13px]">
                <span className="text-sm text-navy-800">{name}</span>
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", st === "ok" ? "text-emerald-700" : "text-amber-700")}>
                  <span className={cn("h-2 w-2 rounded-full", st === "ok" ? "bg-emerald-500" : "bg-amber-500")} />
                  {st === "ok" ? "Operational" : "Degraded"}
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-5 py-3 text-[12.5px] text-navy-500">99.98% uptime over the last 30 days</div>
        </Card>
      </div>

      {/* Dense KPI strip */}
      <Card className="mt-6 overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
          {KPIS.map((k) => {
            const up = k.trend >= 0;
            return (
              <div key={k.label} className="bg-white px-5 py-4">
                <p className="font-display text-[22px] font-semibold tracking-[-0.02em] text-navy-900 tabular">{k.value}</p>
                <p className="mt-1 text-[13px] text-navy-500">{k.label}</p>
                <p className={cn("mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold", up ? "text-emerald-700" : "text-red-700")}>
                  {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(k.trend)}%
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Revenue + top customers */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue" subtitle="Monthly, last 6 months (GHS)"
            action={<Button as={Link} to="/admin/transactions" size="sm" variant="ghost">Transactions</Button>} />
          <CardBody><AreaTrend data={ADMIN_REVENUE} series={[{ key: "revenue", name: "Revenue (GHS)", color: COLORS.brand }]} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Top customers" subtitle="By volume, last 30 days"
            action={<Button as={Link} to="/admin/customers" size="sm" variant="ghost">All</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {topCustomers.map((c, i) => (
              <Link key={c.id} to={`/admin/customers/${c.id}`} className="flex items-center gap-3 px-5 py-[11px] transition hover:bg-surface-muted/60">
                <span className="w-4 shrink-0 text-center font-display text-sm font-semibold text-navy-400 tabular">{i + 1}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-navy-900">{c.org}</p><p className="text-[13px] text-navy-500">{c.plan} plan</p></div>
                <span className="text-sm font-semibold text-navy-900 tabular">{fmtInt(c.sent30)}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent admin activity */}
      <Card className="mt-6">
        <CardHeader title="Recent admin activity" action={<Button as={Link} to="/admin/audit" size="sm" variant="ghost">Audit log</Button>} />
        <div className="divide-y divide-line-soft border-t border-line">
          {AUDIT_LOGS.slice(0, 5).map((a) => (
            <div key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" />
              <div className="min-w-0 flex-1"><p className="truncate font-medium text-navy-900">{a.action} <span className="font-normal text-navy-500">on</span> <span className="font-mono text-[12px] font-normal text-navy-600">{a.target}</span></p><p className="truncate text-[12.5px] text-navy-500">{a.actor}</p></div>
              <span className="shrink-0 text-[12.5px] text-navy-500">{relTime(a.time)}</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

export function AdminCustomers() {
  const navigate = useNavigate();
  const columns = [
    { key: "org", header: "Organization", render: (r) => <div><p className="font-medium text-navy-900">{r.org}</p><p className="text-[12.5px] text-navy-500">{r.email}</p></div> },
    { key: "plan", header: "Plan", render: (r) => <Badge tone="navy">{r.plan}</Badge> },
    { key: "credits", header: "Credits", align: "right", render: (r) => <span className="tabular">{fmtInt(r.credits)}</span> },
    { key: "sent30", header: "Sent (30d)", align: "right", render: (r) => fmtInt(r.sent30) },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "joined", header: "Joined", render: (r) => fmtDate(r.joined) },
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
      <DataTable columns={columns} rows={ADMIN_CUSTOMERS} pageSize={10} searchKeys={["org", "email", "plan", "status"]} onRowClick={(r) => navigate(`/admin/customers/${r.id}`)} emptyIcon={Users2} />
    </>
  );
}

export function AdminCustomerDetails() {
  const { id } = useParams();
  const toast = useToast();
  const c = ADMIN_CUSTOMERS.find((x) => x.id === id) || ADMIN_CUSTOMERS[0];
  const [credit, setCredit] = useState(false);
  const [amount, setAmount] = useState("");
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
          <Button variant="outline" icon={Wallet} onClick={() => setCredit(true)}>Adjust credits</Button>
          <Button variant="outline" icon={Ban} className="text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => toast.success("Customer suspended (demo)")}>Suspend</Button>
        </div>
      </div>
      {DEMO}
      <StatGroup columns={4}>
        <StatCard label="Plan" value={c.plan} icon={BadgeCheck} tone="brand" />
        <StatCard label="Credits" value={fmtInt(c.credits)} icon={Wallet} tone="navy" />
        <StatCard label="Sent (30d)" value={fmtInt(c.sent30)} icon={Activity} tone="green" />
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
      <Modal open={credit} onClose={() => setCredit(false)} title="Adjust credits" subtitle={c.org}
        footer={<><Button variant="outline" onClick={() => setCredit(false)}>Cancel</Button><Button icon={Save} onClick={() => { setCredit(false); toast.success("Credits adjusted (demo)"); }}>Apply</Button></>}>
        <div className="space-y-4">
          <Field label="Adjustment type"><Select><option>Add credits</option><option>Deduct credits</option></Select></Field>
          <Field label="Amount"><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="10000" /></Field>
          <Field label="Reason"><Input placeholder="Goodwill / correction" /></Field>
        </div>
      </Modal>
    </>
  );
}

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
    </>
  );
}

export function AdminCredits() {
  const toast = useToast();
  const rows = ADMIN_CUSTOMERS.slice(0, 12);
  const columns = [
    { key: "org", header: "Customer", render: (r) => <span className="font-medium text-navy-900">{r.org}</span> },
    { key: "credits", header: "Balance", align: "right", render: (r) => fmtInt(r.credits) },
    { key: "plan", header: "Plan", render: (r) => <Badge tone="navy">{r.plan}</Badge> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => toast.success(`Credited ${r.org} (demo)`)}>Credit</Button>
        <Button size="sm" variant="ghost" onClick={() => toast.info("Deducted (demo)")}>Deduct</Button>
      </div>
    )},
  ];
  return (
    <>
      <PageHeader title="Credit management" subtitle="Adjust customer credit balances." />
      {DEMO}
      <DataTable columns={columns} rows={rows} searchKeys={["org", "plan"]} emptyIcon={Wallet} />
    </>
  );
}

export function AdminSenders() {
  const toast = useToast();
  const [items, setItems] = useState(SENDER_IDS.map((s) => ({ ...s, org: "Horizon Retail Group" })));
  const act = (id, status) => { setItems((x) => x.map((s) => s.id === id ? { ...s, status } : s)); toast.success(`Sender ID ${status} (demo)`); };
  const pending = items.filter((s) => s.status === "pending");
  const columns = [
    { key: "name", header: "Sender ID", render: (r) => <span className="font-mono font-semibold text-navy-900">{r.name}</span> },
    { key: "org", header: "Organization" },
    { key: "purpose", header: "Purpose", render: (r) => <span className="text-navy-700">{r.purpose}</span> },
    { key: "created", header: "Requested", render: (r) => fmtDate(r.created) },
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
      <DataTable columns={columns} rows={items} searchKeys={["name", "org", "status"]} emptyIcon={BadgeCheck} />
    </>
  );
}

export function AdminCampaigns() {
  const columns = [
    { key: "name", header: "Campaign", render: (r) => <span className="font-medium text-navy-900">{r.name}</span> },
    { key: "sender", header: "Sender", render: (r) => <span className="font-mono text-[12px] text-navy-600">{r.sender}</span> },
    { key: "recipients", header: "Recipients", align: "right", render: (r) => fmtInt(r.recipients) },
    { key: "deliveredPct", header: "Delivery", render: (r) => <div className="flex items-center gap-2.5"><Progress value={r.deliveredPct} tone="green" className="w-20" /><span className="w-9 text-xs text-navy-600 tabular">{r.deliveredPct}%</span></div> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "created", header: "Created", render: (r) => fmtDate(r.created) },
  ];
  return (
    <>
      <PageHeader title="Campaigns" subtitle="Platform-wide campaign activity." />
      {DEMO}
      <DataTable columns={columns} rows={CAMPAIGNS} pageSize={10} searchKeys={["name", "sender", "status"]} emptyIcon={Megaphone} />
    </>
  );
}

export function AdminTransactions() {
  const paid = TRANSACTIONS.filter((t) => t.status === "paid");
  const columns = [
    { key: "id", header: "Reference", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.id}</span> },
    { key: "package", header: "Package", render: (r) => <Badge tone="navy">{r.package}</Badge> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className="font-semibold text-navy-900 tabular">{fmtGhs(r.amount)}</span> },
    { key: "method", header: "Method" },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "date", header: "Date", render: (r) => fmtDate(r.date) },
  ];
  return (
    <>
      <PageHeader title="Transactions" subtitle="Payments and credit purchases across the platform." />
      {DEMO}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Revenue (shown)" value={fmtGhs(paid.reduce((a, t) => a + t.amount, 0))} icon={DollarSign} tone="brand" />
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
        <StatCard label="Avg latency" value="176 ms" icon={Zap} tone="amber" />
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

export function AdminConfig() {
  const toast = useToast();
  const [cfg, setCfg] = useState({ maintenance: false, newSignups: true, apiEnabled: true, defaultRoute: "GH-Primary", rateLimit: 60, senderAutoApprove: false });
  return (
    <>
      <PageHeader title="Configuration" subtitle="Platform-wide operational settings."
        actions={<Button icon={Save} onClick={() => toast.success("Configuration saved (demo)")}>Save</Button>} />
      {DEMO}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Platform toggles" />
          <div className="divide-y divide-line-soft border-t border-line">
            {[["maintenance", "Maintenance mode", "Temporarily disable customer access"], ["newSignups", "Allow new sign-ups", "Enable account registration"], ["apiEnabled", "API access", "Platform-wide API availability"], ["senderAutoApprove", "Auto-approve sender IDs", "Skip manual review (not recommended)"]].map(([k, t, d]) => (
              <div key={k} className="flex items-center justify-between px-5 py-4">
                <div className="pr-4"><p className="text-sm font-medium text-navy-900">{t}</p><p className="mt-0.5 text-[13px] text-navy-500">{d}</p></div>
                <Toggle checked={cfg[k]} onChange={(v) => setCfg((c) => ({ ...c, [k]: v }))} label={t} />
              </div>
            ))}
          </div>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Routing & limits" />
          <CardBody className="space-y-4">
            <Field label="Default SMS route"><Select value={cfg.defaultRoute} onChange={(e) => setCfg((c) => ({ ...c, defaultRoute: e.target.value }))}>{["GH-Primary", "GH-Failover", "International"].map((r) => <option key={r}>{r}</option>)}</Select></Field>
            <Field label="API rate limit (req/min)"><Input type="number" value={cfg.rateLimit} onChange={(e) => setCfg((c) => ({ ...c, rateLimit: e.target.value }))} /></Field>
            <p className="flex items-start gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-[13px] text-navy-600"><Server size={14} className="mt-0.5 shrink-0 text-navy-400" /> Changes apply to all customers on the next request cycle.</p>
          </CardBody>
        </Card>
      </div>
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
    { key: "role", header: "Role", render: (r) => <Badge tone="navy">{r.role}</Badge> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "lastActive", header: "Last active", render: (r) => r.lastActive ? relTime(r.lastActive) : "Never" },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => <Button size="sm" variant="ghost" aria-label="Toggle status" icon={Ban} onClick={() => { setUsers((u) => u.map((x) => x.id === r.id ? { ...x, status: x.status === "active" ? "suspended" : "active" } : x)); toast.info("Status changed (demo)"); }} /> },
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
  const columns = [
    { key: "actor", header: "Actor", render: (r) => <span className="font-mono text-xs text-navy-800">{r.actor}</span> },
    { key: "action", header: "Action", render: (r) => <span className="font-medium text-navy-900">{r.action}</span> },
    { key: "target", header: "Target", render: (r) => <span className="font-mono text-xs text-navy-700">{r.target}</span> },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-xs text-navy-600">{r.ip}</span> },
    { key: "time", header: "Time", render: (r) => <span title={fmtDateTime(r.time)}>{relTime(r.time)}</span> },
  ];
  return (
    <>
      <PageHeader title="Audit log" subtitle="A record of administrative actions." />
      {DEMO}
      <DataTable columns={columns} rows={AUDIT_LOGS} pageSize={12} searchKeys={["actor", "action", "target", "ip"]} emptyIcon={ShieldAlert} />
    </>
  );
}
