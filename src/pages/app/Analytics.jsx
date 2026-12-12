import { useState } from "react";
import { Download, Mail, History, LineChart, CheckCircle2, Send, XCircle, Gauge } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Progress from "../../components/ui/Progress";
import DataTable from "../../components/ui/DataTable";
import { Select } from "../../components/ui/Field";
import Modal from "../../components/ui/Modal";
import { Field, Input } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { Bars, AreaTrend, LineTrend, Donut } from "../../components/charts/Charts";
import { fmtInt, fmtPct, fmtDateTime, relTime } from "../../lib/format";
import { VOLUME_DAILY, VOLUME_MONTHLY, DELIVERY_SPLIT, MESSAGES, CAMPAIGNS, COLORS } from "../../data/mock";

export function Reports() {
  const toast = useToast();
  const [range, setRange] = useState("30");
  const [emailOpen, setEmailOpen] = useState(false);
  return (
    <>
      <PageHeader title="Delivery reports" subtitle="Track delivery performance across your messaging."
        actions={<>
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-36">
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </Select>
          <Button variant="outline" icon={Mail} onClick={() => setEmailOpen(true)}>Email report</Button>
          <Button icon={Download} onClick={() => toast.success("Report exported (demo)")}>Export</Button>
        </>} />
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Total sent" value="1.28M" icon={Send} tone="brand" trend={8.4} />
        <StatCard label="Delivered" value="1.21M" icon={CheckCircle2} tone="green" trend={6.1} />
        <StatCard label="Failed" value="34,180" icon={XCircle} tone="red" trend={-2.3} />
        <StatCard label="Delivery rate" value={fmtPct(94.2)} icon={Gauge} tone="amber" trend={1.2} />
      </StatGroup>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Daily volume" subtitle="Delivered and failed messages per day" />
          <CardBody>
            <Bars data={VOLUME_DAILY} series={[
              { key: "delivered", name: "Delivered", color: COLORS.green },
              { key: "failed", name: "Failed", color: COLORS.red },
            ]} stacked />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Delivery outcome" subtitle="Share of all messages in this period" />
          <CardBody>
            <Donut data={DELIVERY_SPLIT} />
            <ul className="mt-3 divide-y divide-line-soft border-t border-line-soft">
              {DELIVERY_SPLIT.map((d) => (
                <li key={d.name} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="flex items-center gap-2.5 text-navy-700"><span className="h-2 w-2 rounded-full" style={{ background: d.color }} /> {d.name}</span>
                  <span className="font-semibold text-navy-900 tabular">{fmtPct(d.value)}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title="Monthly trend" subtitle="Messages sent and delivered each month" />
        <CardBody><AreaTrend data={VOLUME_MONTHLY} series={[{ key: "sent", name: "Sent", color: COLORS.brand }, { key: "delivered", name: "Delivered", color: COLORS.green }]} /></CardBody>
      </Card>

      <Modal open={emailOpen} onClose={() => setEmailOpen(false)} title="Email this report"
        footer={<><Button variant="outline" onClick={() => setEmailOpen(false)}>Cancel</Button><Button icon={Mail} onClick={() => { setEmailOpen(false); toast.success("Report emailed (demo)"); }}>Send report</Button></>}>
        <div className="space-y-4">
          <Field label="Recipient email" required><Input type="email" placeholder="ops@horizonretail.gh" /></Field>
          <Field label="Format"><Select><option>PDF</option><option>CSV</option><option>Excel</option></Select></Field>
        </div>
      </Modal>
    </>
  );
}

export function MessageHistory() {
  const columns = [
    { key: "recipient", header: "Recipient" },
    { key: "sender", header: "Sender", render: (r) => <span className="font-mono text-[12.5px] font-medium text-navy-800">{r.sender}</span> },
    { key: "content", header: "Message", sortable: false, render: (r) => <span className="line-clamp-1 max-w-xs text-navy-700">{r.content}</span> },
    { key: "segments", header: "Parts", align: "right", render: (r) => <span className="tabular">{r.segments}</span> },
    { key: "cost", header: "Credits", align: "right", render: (r) => <span className="tabular">{r.cost}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "date", header: "Sent", render: (r) => <span className="text-navy-600" title={fmtDateTime(r.date)}>{relTime(r.date)}</span> },
  ];
  return (
    <>
      <PageHeader title="Message history" subtitle="A searchable log of every message you've sent." />
      <DataTable columns={columns} rows={MESSAGES} pageSize={12} searchKeys={["recipient", "sender", "content", "status"]} emptyIcon={History} />
    </>
  );
}

export function CampaignAnalytics() {
  const completed = CAMPAIGNS.filter((c) => c.status === "completed");
  const best = [...completed].sort((a, b) => b.deliveredPct - a.deliveredPct).slice(0, 6);
  const chartData = best.map((c) => ({ label: c.name.split(" ")[0], delivered: c.delivered, failed: c.failed }));
  return (
    <>
      <PageHeader title="Campaign analytics" subtitle="Compare performance across your campaigns." />
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Campaigns run" value={completed.length} icon={LineChart} tone="brand" />
        <StatCard label="Average delivery" value={fmtPct(completed.reduce((a, c) => a + c.deliveredPct, 0) / (completed.length || 1))} icon={Gauge} tone="green" />
        <StatCard label="Total reach" value={fmtInt(completed.reduce((a, c) => a + c.recipients, 0))} icon={Send} tone="navy" />
        <StatCard label="Total delivered" value={fmtInt(completed.reduce((a, c) => a + c.delivered, 0))} icon={CheckCircle2} tone="amber" />
      </StatGroup>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Delivered and failed" subtitle="Your six best-performing campaigns" />
          <CardBody><Bars data={chartData} series={[{ key: "delivered", name: "Delivered", color: COLORS.green }, { key: "failed", name: "Failed", color: COLORS.red }]} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Delivery rate" subtitle="Monthly share of messages delivered" />
          <CardBody><LineTrend data={VOLUME_MONTHLY.map((m) => ({ label: m.label, rate: Math.round((m.delivered / m.sent) * 1000) / 10 }))} series={[{ key: "rate", name: "Delivery %", color: COLORS.brand }]} /></CardBody>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title="Campaign leaderboard" subtitle="Ranked by delivery rate" />
        <ol className="divide-y divide-line-soft border-t border-line-soft">
          {best.map((c, i) => (
            <li key={c.id} className="flex items-center gap-4 px-5 py-3.5">
              <span className="w-6 font-display text-lg font-semibold text-navy-300 tabular">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-navy-900">{c.name}</p>
                <p className="text-[12.5px] text-navy-500"><span className="font-mono">{c.sender}</span><span className="mx-1.5 text-navy-300">/</span><span className="tabular">{fmtInt(c.recipients)}</span> recipients</p>
              </div>
              <div className="hidden w-48 items-center gap-3 sm:flex"><Progress value={c.deliveredPct} tone="green" /><span className="w-12 text-right text-sm font-semibold text-navy-900 tabular">{c.deliveredPct}%</span></div>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
