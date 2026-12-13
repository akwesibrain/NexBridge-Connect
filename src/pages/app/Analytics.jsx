import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Download, History, LineChart, CheckCircle2, Send, XCircle, Gauge, RefreshCw } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Progress from "../../components/ui/Progress";
import DataTable from "../../components/ui/DataTable";
import { Select } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { Bars, AreaTrend, Donut } from "../../components/charts/Charts";
import { fmtInt, fmtGhs, fmtPct, fmtDateTime, relTime } from "../../lib/format";
import { fetchSmsMessages, checkSmsStatus } from "../../services/smsGateway";
import { COLORS } from "../../data/mock";

const isDelivered = (s) => ["delivered", "sent", "success"].includes(String(s || "").toLowerCase());
const isFailed = (s) => ["failed", "error", "rejected"].includes(String(s || "").toLowerCase());

function exportCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function Reports() {
  const toast = useToast();
  const [range, setRange] = useState("30");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSmsMessages(500);
      setMessages(data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const days = Number(range) || 30;
    const cutoff = Date.now() - days * 86400_000;
    return messages.filter((m) => new Date(m.date).getTime() >= cutoff);
  }, [messages, range]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const delivered = filtered.filter((m) => isDelivered(m.status)).length;
    const failed = filtered.filter((m) => isFailed(m.status)).length;
    const pending = Math.max(0, total - delivered - failed);
    const rate = total > 0 ? (delivered / total) * 100 : 0;
    return { total, delivered, failed, pending, rate };
  }, [filtered]);

  const dailyData = useMemo(() => {
    const days = Math.min(Number(range) || 14, 14);
    const buckets = [];
    const map = new Map();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      const entry = { key, label, delivered: 0, failed: 0, sent: 0 };
      buckets.push(entry);
      map.set(key, entry);
    }
    for (const m of filtered) {
      const key = new Date(m.date).toISOString().slice(0, 10);
      const b = map.get(key);
      if (!b) continue;
      b.sent += 1;
      if (isDelivered(m.status)) b.delivered += 1;
      else if (isFailed(m.status)) b.failed += 1;
    }
    return buckets;
  }, [filtered, range]);

  const splitData = useMemo(() => {
    const t = stats.total || 1;
    return [
      { name: "Delivered / Sent", value: Math.round((stats.delivered / t) * 1000) / 10, color: COLORS.green },
      { name: "Queued / Pending", value: Math.round((stats.pending / t) * 1000) / 10, color: COLORS.amber },
      { name: "Failed", value: Math.round((stats.failed / t) * 1000) / 10, color: COLORS.red },
    ];
  }, [stats]);

  const handleExport = () => {
    if (!filtered.length) return toast.info("No messages in this date range to export");
    exportCsv(
      `nexbridge-delivery-report-${range}d.csv`,
      ["Date", "Recipient", "Sender", "Segments", "Cost GHS", "Status", "Message"],
      filtered.map((m) => [m.date, m.recipient, m.sender, m.segments, m.cost, m.status, m.content])
    );
    toast.success(`Exported ${filtered.length} messages to CSV`);
  };

  return (
    <>
      <PageHeader title="Delivery Reports" subtitle="Live delivery performance computed from your outbound SMS history."
        actions={<>
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-36">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </Select>
          <Button variant="outline" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>
          <Button icon={Download} onClick={handleExport}>Export CSV</Button>
        </>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total sent" value={loading ? "…" : fmtInt(stats.total)} icon={Send} tone="brand" />
        <StatCard label="Delivered / Sent" value={loading ? "…" : fmtInt(stats.delivered)} icon={CheckCircle2} tone="green" />
        <StatCard label="Failed" value={loading ? "…" : fmtInt(stats.failed)} icon={XCircle} tone="red" />
        <StatCard label="Delivery rate" value={loading ? "…" : stats.total ? fmtPct(stats.rate) : "—"} icon={Gauge} tone="amber" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Daily volume" subtitle="Delivered vs failed over recent days" />
          <CardBody>
            {stats.total === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center text-center text-sm text-navy-500">
                <BarChart3 size={28} className="mb-2 text-navy-300" />
                <p>No outbound SMS logged in the last {range} days.</p>
                <p className="mt-1 text-xs text-navy-400">Send a message from Quick SMS or Bulk SMS to see live charts here.</p>
              </div>
            ) : (
              <Bars data={dailyData} series={[
                { key: "delivered", name: "Delivered", color: COLORS.green },
                { key: "failed", name: "Failed", color: COLORS.red },
              ]} stacked />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Delivery split" />
          <CardBody>
            {stats.total === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-navy-500">No delivery data yet.</div>
            ) : (
              <>
                <Donut data={splitData} />
                <div className="mt-2 space-y-2">
                  {splitData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-navy-700"><span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} /> {d.name}</span>
                      <span className="font-semibold text-navy-900">{fmtPct(d.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title="Daily trend" subtitle="Total sent vs delivered" />
        <CardBody>
          <AreaTrend data={dailyData} series={[{ key: "sent", name: "Sent", color: COLORS.brand }, { key: "delivered", name: "Delivered", color: COLORS.green }]} />
        </CardBody>
      </Card>
    </>
  );
}

export function MessageHistory() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingId, setCheckingId] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await fetchSmsMessages(100);
    setRows(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const refreshRow = async (r) => {
    if (!r.messageId) return toast.info("No gateway message ID for this record");
    setCheckingId(r.id);
    const res = await checkSmsStatus(r.messageId);
    setCheckingId(null);
    if (res?.error) {
      toast.error(res.error);
      return;
    }
    setRows((prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, status: res.status || x.status, providerMsg: res.msg || x.providerMsg } : x))
    );
    toast.success(res.msg || "Status updated");
  };

  const columns = [
    { key: "recipient", header: "Recipient", render: (r) => <div><p className="font-mono text-xs font-semibold text-navy-900">{r.recipient}</p>{r.messageId && <p className="font-mono text-[10px] text-navy-400">{r.messageId}</p>}</div> },
    { key: "sender", header: "Sender", render: (r) => <Badge tone="navy">{r.sender}</Badge> },
    { key: "content", header: "Message", sortable: false, render: (r) => <span className="line-clamp-1 max-w-xs text-navy-700" title={r.content}>{r.content}</span> },
    { key: "segments", header: "Seg.", align: "right" },
    { key: "cost", header: "Cost", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.cost)}</span> },
    { key: "status", header: "Status", render: (r) => <div className="flex flex-col items-start gap-0.5"><Badge status={r.status} />{r.providerMsg && <span className="text-[10px] text-navy-400">{r.providerMsg}</span>}</div> },
    { key: "date", header: "Date", render: (r) => <span title={fmtDateTime(r.date)}>{relTime(r.date)}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.messageId ? (
      <Button size="sm" variant="ghost" icon={RefreshCw} loading={checkingId === r.id} onClick={() => refreshRow(r)}>Status</Button>
    ) : null },
  ];
  return (
    <>
      <PageHeader title="Message History" subtitle="Live log of outbound SMS sent through NexBridge."
        actions={<Button size="sm" variant="outline" icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>} />
      <DataTable columns={columns} rows={rows} loading={loading} pageSize={12} searchKeys={["recipient", "sender", "content", "status", "messageId"]} emptyIcon={History} emptyTitle="No messages sent yet" emptyMessage="Send your first message from Quick SMS to see delivery reports here." />
    </>
  );
}

export function CampaignAnalytics() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSmsMessages(500).then((data) => {
      setMessages(data || []);
      setLoading(false);
    });
  }, []);

  const bySender = useMemo(() => {
    const map = new Map();
    for (const m of messages) {
      const key = m.sender || "NexBridge";
      const cur = map.get(key) || { id: key, name: key, recipients: 0, delivered: 0, failed: 0, cost: 0 };
      cur.recipients += 1;
      if (isDelivered(m.status)) cur.delivered += 1;
      else if (isFailed(m.status)) cur.failed += 1;
      cur.cost += Number(m.cost || 0);
      map.set(key, cur);
    }
    return [...map.values()]
      .map((s) => ({ ...s, deliveredPct: s.recipients ? Math.round((s.delivered / s.recipients) * 100) : 0 }))
      .sort((a, b) => b.recipients - a.recipients);
  }, [messages]);

  const totalDelivered = messages.filter((m) => isDelivered(m.status)).length;
  const avgPct = messages.length ? (totalDelivered / messages.length) * 100 : 0;

  return (
    <>
      <PageHeader title="Campaign Analytics" subtitle="Live delivery breakdown grouped by Sender ID." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active sender IDs" value={loading ? "…" : fmtInt(bySender.length)} icon={LineChart} tone="brand" />
        <StatCard label="Avg. delivery" value={loading ? "…" : messages.length ? fmtPct(avgPct) : "—"} icon={Gauge} tone="green" />
        <StatCard label="Total recipients" value={loading ? "…" : fmtInt(messages.length)} icon={Send} tone="navy" />
        <StatCard label="Total delivered" value={loading ? "…" : fmtInt(totalDelivered)} icon={CheckCircle2} tone="amber" />
      </div>
      <Card>
        <CardHeader title="Sender ID leaderboard" subtitle="Ranked by total messages sent" />
        {bySender.length === 0 ? (
          <CardBody className="py-10 text-center text-sm text-navy-500">
            No SMS campaign data recorded yet. Dispatch a message via Quick SMS or Bulk SMS to track performance here.
          </CardBody>
        ) : (
          <div className="divide-y divide-[#f6f1ea]">
            {bySender.map((c, i) => (
              <div key={c.id} className="flex items-center gap-4 px-5 py-3">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-surface-sunken text-xs font-bold text-navy-700">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-sm font-semibold text-navy-900">{c.name}</p>
                  <p className="text-xs text-navy-600">{fmtInt(c.recipients)} sent · {fmtGhs(c.cost)} spend</p>
                </div>
                <div className="flex w-40 items-center gap-2">
                  <Progress value={c.deliveredPct} tone="green" />
                  <span className="w-10 text-right text-sm font-semibold text-navy-900">{c.deliveredPct}%</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
