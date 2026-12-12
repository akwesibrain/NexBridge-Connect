import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Send, Trash2, Eye, Layers, Users2, CheckCircle2, Clock, FileText, Plus, Variable,
  ChevronRight, ChevronLeft, CalendarClock, Megaphone, Save, Pencil, Copy,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Progress from "../../components/ui/Progress";
import Tabs from "../../components/ui/Tabs";
import Modal from "../../components/ui/Modal";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import { Field, Input, Textarea, Select } from "../../components/ui/Field";
import Skeleton from "../../components/ui/Skeleton";
import { useMockLoad } from "../../lib/useMockLoad";
import { useToast } from "../../components/ui/Toast.jsx";
import { smsSegments, fmtInt, fmtDate, fmtDateTime, relTime } from "../../lib/format";
import {
  SENDER_IDS, GROUPS, TEMPLATES, CAMPAIGNS, SCHEDULED, MESSAGES, COUNTRIES, ORG,
} from "../../data/mock";

const approvedSenders = SENDER_IDS.filter((s) => s.status === "approved");

// ── Reusable message composer card ──────────────────────────────
function Composer({ value, onChange, variables }) {
  const seg = smsSegments(value);
  const insert = (v) => onChange(`${value}${v}`);
  return (
    <div>
      <Textarea rows={6} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type your message…" />
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-navy-500">
        <span><span className="font-medium text-navy-800 tabular">{seg.length}</span> characters</span>
        <span><span className="font-medium text-navy-800 tabular">{seg.segments}</span> segment{seg.segments === 1 ? "" : "s"}</span>
        <span><span className="font-medium text-navy-800 tabular">{seg.perSegment - (seg.length % seg.perSegment || seg.perSegment)}</span> left in this segment</span>
        {seg.unicode && <Badge tone="amber">Unicode, 70 per segment</Badge>}
      </div>
      {variables && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-navy-500"><Variable size={13} /> Insert variable</span>
          {["{name}", "{first_name}", "{amount}", "{code}", "{link}"].map((variableToken) => (
            <button key={variableToken} type="button" onClick={() => insert(variableToken)}
              className="rounded-md border border-line bg-white px-2 py-0.5 font-mono text-[11.5px] text-brand-700 transition hover:border-brand-200 hover:bg-brand-50">{variableToken}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function PhonePreview({ sender, message }) {
  return (
    <div className="mx-auto w-full max-w-[250px]">
      <div className="rounded-[2.2rem] bg-night p-[7px] shadow-pop ring-1 ring-black/5">
        <div className="overflow-hidden rounded-[1.8rem] bg-white">
          <div className="flex flex-col items-center border-b border-line bg-surface-muted/80 px-4 pb-3 pt-5">
            <span className="mb-3 h-1 w-14 rounded-full bg-navy-200" />
            <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-200 font-display text-[12px] font-semibold text-navy-600">{(sender || "S").slice(0, 1)}</span>
            <p className="mt-1.5 text-[12px] font-semibold text-navy-900">{sender || "Sender"}</p>
          </div>
          <div className="min-h-[190px] px-3 py-4">
            <p className="mb-2 text-center text-[10.5px] text-navy-400">Text message, now</p>
            <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-[18px] rounded-bl-[6px] bg-navy-100 px-3.5 py-2.5 text-[12.5px] leading-snug text-navy-900">
              {message || <span className="text-navy-400">Your message preview appears here.</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryRows({ rows }) {
  return (
    <dl className="divide-y divide-line-soft">
      {rows.map(([rowLabel, rowValue]) => (
        <div key={rowLabel} className="flex items-center justify-between py-2.5 text-sm">
          <dt className="text-navy-500">{rowLabel}</dt>
          <dd className="font-medium text-navy-900 tabular">{rowValue}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── Quick SMS ───────────────────────────────────────────────────
export function QuickSms() {
  const toast = useToast();
  const [dial, setDial] = useState("+233");
  const [recipients, setRecipients] = useState("");
  const [sender, setSender] = useState(approvedSenders[0]?.name || "");
  const [message, setMessage] = useState("");
  const [tplOpen, setTplOpen] = useState(false);

  const count = recipients.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).length;
  const seg = smsSegments(message);
  const cost = count * seg.segments;

  const [sending, setSending] = useState(false);
  const send = () => {
    if (!count) return toast.error("Add at least one recipient");
    if (!message.trim()) return toast.error("Message cannot be empty");
    setSending(true);
    setTimeout(() => {
      setSending(false);
      toast.success(`Queued ${fmtInt(count)} message${count === 1 ? "" : "s"} (demo)`);
      setRecipients(""); setMessage("");
    }, 1100);
  };

  return (
    <>
      <PageHeader title="Quick SMS" subtitle="Send a message to one or more recipients instantly."
        actions={<Button variant="outline" icon={FileText} onClick={() => setTplOpen(true)}>Use template</Button>} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardBody className="space-y-4">
              <Field label="Sender ID" hint="Only approved sender IDs can be used.">
                <Select value={sender} onChange={(e) => setSender(e.target.value)}>
                  {approvedSenders.map((s) => <option key={s.id}>{s.name}</option>)}
                </Select>
              </Field>
              <Field label="Recipients" hint="Separate multiple numbers with commas or new lines.">
                <div className="flex gap-2">
                  <Select value={dial} onChange={(e) => setDial(e.target.value)} className="w-40 shrink-0">
                    {COUNTRIES.map((c) => <option key={c.code} value={c.dial}>{c.name} ({c.dial})</option>)}
                  </Select>
                  <div className="flex-1"><Input value={recipients} onChange={(e) => setRecipients(e.target.value)} placeholder="201234567, 244112233" /></div>
                </div>
              </Field>
              <Field label="Message">
                <Composer value={message} onChange={setMessage} />
              </Field>
            </CardBody>
          </Card>
        </div>

        <Card className="h-fit overflow-hidden lg:sticky lg:top-0">
          <div className="bg-surface-muted/70 px-5 py-7"><PhonePreview sender={sender} message={message} /></div>
          <div className="border-t border-line p-5">
            <p className="text-[13px] text-navy-500">This send will use</p>
            <p className="mt-1 font-display text-[32px] font-semibold leading-none tracking-display text-navy-900 tabular">{fmtInt(cost)} <span className="text-base font-medium tracking-normal text-navy-500">credits</span></p>
            <div className="mt-4"><SummaryRows rows={[["Recipients", fmtInt(count)], ["Segments per message", seg.segments], ["Encoding", seg.unicode ? "Unicode" : "GSM-7"], ["Balance after send", fmtInt(Math.max(0, ORG.credits - cost))]]} /></div>
            <div className="mt-4 flex gap-2">
              <Button variant="outline" disabled={sending} onClick={() => { setRecipients(""); setMessage(""); }}>Clear</Button>
              <Button className="flex-1" icon={Send} loading={sending} onClick={send}>{sending ? "Sending…" : "Send message"}</Button>
            </div>
          </div>
        </Card>
      </div>

      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="Choose a template" size="lg">
        <div className="grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => { setMessage(t.body); setTplOpen(false); toast.info("Template inserted"); }}
              className="rounded-xl border border-line p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40">
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-navy-900">{t.name}</span><Badge tone="navy">{t.category}</Badge></div>
              <p className="mt-2 line-clamp-2 text-[13px] text-navy-600">{t.body}</p>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

// ── Bulk SMS (multi-step) ───────────────────────────────────────
const STEPS = ["Audience", "Sender", "Compose", "Review"];
export function BulkSms() {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [groups, setGroups] = useState([]);
  const [sender, setSender] = useState(approvedSenders[0]?.name || "");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [schedule, setSchedule] = useState(false);
  const [when, setWhen] = useState("");

  const audience = GROUPS.filter((g) => groups.includes(g.id)).reduce((a, g) => a + g.count, 0);
  const seg = smsSegments(message);
  const cost = audience * seg.segments;
  const toggle = (id) => setGroups((g) => g.includes(id) ? g.filter((x) => x !== id) : [...g, id]);
  const canNext = [groups.length > 0, !!sender, message.trim().length > 0 && name.trim().length > 0, true][step];

  const [launching, setLaunching] = useState(false);
  const launch = () => {
    setLaunching(true);
    setTimeout(() => {
      setLaunching(false);
      toast.success(schedule ? "Campaign scheduled (demo)" : "Campaign launched (demo)");
      setStep(0); setGroups([]); setName(""); setMessage(""); setSchedule(false);
    }, 1300);
  };

  return (
    <>
      <PageHeader title="Bulk SMS" subtitle="Create and send a campaign to your contact groups." />
      {/* Stepper */}
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Campaign steps">
        {STEPS.map((stepLabel, stepIndex) => (
          <li key={stepLabel} aria-current={stepIndex === step ? "step" : undefined}>
            <div className={`h-1 rounded-full transition-colors ${stepIndex <= step ? "bg-brand-600" : "bg-navy-200"}`} />
            <p className={`mt-2.5 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium ${stepIndex === step ? "flex" : "hidden sm:flex"} ${stepIndex === step ? "text-navy-900" : stepIndex < step ? "text-brand-700" : "text-navy-400"}`}>
              {stepIndex < step ? <CheckCircle2 size={14} /> : <span className="tabular">{stepIndex + 1}.</span>}
              <span>{stepLabel}</span>
            </p>
          </li>
        ))}
      </ol>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardBody>
              {step === 0 && (
                <div className="space-y-3">
                  <h3 className="font-sans text-[15px] font-semibold text-navy-900">Who should receive this?</h3>
                  {GROUPS.map((g) => (
                    <label key={g.id} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition ${groups.includes(g.id) ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500" : "border-line hover:border-line-strong hover:bg-surface-muted/60"}`}>
                      <div className="flex items-center gap-3">
                        <input type="checkbox" checked={groups.includes(g.id)} onChange={() => toggle(g.id)} className="h-4 w-4 rounded border-line-strong accent-brand-600" />
                        <span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white text-navy-600"><Users2 size={16} /></span>
                        <div className="min-w-0"><p className="truncate text-sm font-medium text-navy-900">{g.name}</p><p className="text-[12.5px] text-navy-500">Updated {relTime(g.updated)}</p></div>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-navy-900 tabular">{fmtInt(g.count)} <span className="hidden font-normal text-navy-500 sm:inline">contacts</span></span>
                    </label>
                  ))}
                </div>
              )}
              {step === 1 && (
                <div className="space-y-3">
                  <h3 className="font-sans text-[15px] font-semibold text-navy-900">Which name should it come from?</h3>
                  {approvedSenders.map((s) => (
                    <label key={s.id} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition ${sender === s.name ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500" : "border-line hover:border-line-strong hover:bg-surface-muted/60"}`}>
                      <div className="flex items-center gap-3">
                        <input type="radio" name="snd" checked={sender === s.name} onChange={() => setSender(s.name)} className="accent-brand-600" />
                        <div><p className="font-mono text-[13px] font-medium text-navy-900">{s.name}</p><p className="text-[12.5px] text-navy-500">{s.purpose}</p></div>
                      </div>
                      <Badge status="approved" />
                    </label>
                  ))}
                </div>
              )}
              {step === 2 && (
                <div className="space-y-4">
                  <Field label="Campaign name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="November Promo 2026" /></Field>
                  <Field label="Message"><Composer value={message} onChange={setMessage} variables /></Field>
                  <label className="flex items-center gap-2 text-sm text-navy-800"><input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} className="h-4 w-4 rounded border-line-strong accent-brand-600" /> Schedule for later</label>
                  {schedule && <Field label="Send at"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>}
                </div>
              )}
              {step === 3 && (
                <div className="space-y-4">
                  <h3 className="font-sans text-[15px] font-semibold text-navy-900">Review before you send</h3>
                  <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-line text-sm sm:grid-cols-2">
                    {[["Campaign", name || "Not set"], ["Sender ID", sender], ["Groups", groups.length], ["Audience", fmtInt(audience)], ["Segments / msg", seg.segments], ["Estimated credits", fmtInt(cost)], ["Delivery", schedule ? `Scheduled ${when ? fmtDateTime(when) : ""}` : "Send immediately"]].map(([k, v]) => (
                      <div key={k} className="bg-white px-4 py-3"><dt className="text-[12.5px] text-navy-500">{k}</dt><dd className="mt-0.5 font-medium text-navy-900">{v}</dd></div>
                    ))}
                  </dl>
                  <div className="rounded-xl border border-line bg-surface-muted/60 p-4"><p className="text-[12.5px] font-medium text-navy-500">Message</p><p className="mt-1 whitespace-pre-wrap text-sm text-navy-800">{message || "No message yet"}</p></div>
                </div>
              )}
              <div className="-mx-5 -mb-5 mt-6 flex items-center justify-between border-t border-line bg-surface-muted/60 px-5 py-3.5">
                <Button variant="ghost" icon={ChevronLeft} disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</Button>
                {step < 3
                  ? <Button iconRight={ChevronRight} disabled={!canNext} onClick={() => setStep((s) => s + 1)}>Continue</Button>
                  : <div className="flex gap-2"><Button variant="outline" icon={Save} disabled={launching} onClick={() => toast.info("Saved as draft (demo)")}>Save draft</Button><Button icon={schedule ? CalendarClock : Send} loading={launching} onClick={launch}>{launching ? (schedule ? "Scheduling…" : "Launching…") : (schedule ? "Schedule" : "Launch campaign")}</Button></div>}
              </div>
            </CardBody>
          </Card>
        </div>
        <Card className="h-fit overflow-hidden">
          <div className="bg-surface-muted/70 px-5 py-7"><PhonePreview sender={sender} message={message} /></div>
          <div className="border-t border-line p-5">
            <p className="text-[13px] text-navy-500">Estimated cost</p>
            <p className="mt-1 font-display text-[32px] font-semibold leading-none tracking-display text-navy-900 tabular">{fmtInt(cost)} <span className="text-base font-medium tracking-normal text-navy-500">credits</span></p>
            <div className="mt-4"><SummaryRows rows={[["Groups selected", groups.length], ["Audience size", fmtInt(audience)], ["Segments per message", seg.segments], ["Balance after send", fmtInt(Math.max(0, ORG.credits - cost))]]} /></div>
          </div>
        </Card>
      </div>
    </>
  );
}

// ── Campaigns ───────────────────────────────────────────────────
export function Campaigns() {
  const toast = useToast();
  const [tab, setTab] = useState("all");
  const [detail, setDetail] = useState(null);
  const filtered = tab === "all" ? CAMPAIGNS : CAMPAIGNS.filter((c) => c.status === tab);
  const counts = (s) => CAMPAIGNS.filter((c) => c.status === s).length;

  const columns = [
    { key: "name", header: "Campaign", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="text-[12.5px] text-navy-500"><span className="font-mono text-[11.5px]">{r.sender}</span>, {fmtDate(r.created)}</p></div> },
    { key: "recipients", header: "Recipients", align: "right", render: (r) => <span className="tabular">{fmtInt(r.recipients)}</span> },
    { key: "deliveredPct", header: "Delivered", render: (r) => <div className="flex items-center gap-2.5"><Progress value={r.deliveredPct} tone="green" className="w-20" /><span className="w-9 text-xs text-navy-600 tabular">{r.deliveredPct}%</span></div> },
    { key: "failed", header: "Failed", align: "right", render: (r) => <span className={r.failed ? "text-red-700 tabular" : "text-navy-400 tabular"}>{fmtInt(r.failed)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => <Button size="sm" variant="ghost" icon={Eye} onClick={() => setDetail(r)}>View</Button> },
  ];

  return (
    <>
      <PageHeader title="Campaigns" subtitle="Monitor and manage your bulk messaging campaigns."
        actions={<Button as={Link} to="/app/bulk-sms" icon={Plus}>New campaign</Button>} />
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Total campaigns" value={CAMPAIGNS.length} icon={Megaphone} tone="brand" />
        <StatCard label="Completed" value={counts("completed")} icon={CheckCircle2} tone="green" />
        <StatCard label="Scheduled" value={counts("scheduled")} icon={CalendarClock} tone="amber" />
        <StatCard label="Drafts" value={counts("draft")} icon={FileText} tone="navy" />
      </StatGroup>
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[
        { id: "all", label: "All", count: CAMPAIGNS.length }, { id: "completed", label: "Completed", count: counts("completed") },
        { id: "scheduled", label: "Scheduled", count: counts("scheduled") }, { id: "processing", label: "Processing", count: counts("processing") },
        { id: "draft", label: "Drafts", count: counts("draft") }, { id: "cancelled", label: "Cancelled", count: counts("cancelled") },
      ]} />
      <DataTable columns={columns} rows={filtered} searchKeys={["name", "sender", "status"]} emptyIcon={Megaphone} emptyTitle="No campaigns here" />

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name} subtitle={`Sender ${detail?.sender}`} size="lg"
        footer={<><Button variant="outline" onClick={() => toast.success("Report exported (demo)")}>Export report</Button><Button onClick={() => setDetail(null)}>Close</Button></>}>
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Recipients", fmtInt(detail.recipients)], ["Delivered", fmtInt(detail.delivered)], ["Failed", fmtInt(detail.failed)], ["Pending", fmtInt(detail.pending)]].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-line bg-surface-muted/60 p-3.5"><p className="text-[12.5px] text-navy-500">{k}</p><p className="mt-1 font-display text-xl font-semibold tracking-[-0.02em] text-navy-900 tabular">{v}</p></div>
              ))}
            </div>
            <div><div className="mb-2 flex justify-between text-sm"><span className="text-navy-500">Delivery rate</span><span className="font-semibold text-navy-900 tabular">{detail.deliveredPct}%</span></div><Progress value={detail.deliveredPct} tone="green" /></div>
            <div className="flex items-center justify-between border-t border-line pt-4 text-sm"><span className="text-navy-500">Status</span><Badge status={detail.status} /></div>
          </div>
        )}
      </Modal>
    </>
  );
}

// ── Scheduled ───────────────────────────────────────────────────
export function Scheduled() {
  const toast = useToast();
  const rows = SCHEDULED;
  const columns = [
    { key: "name", header: "Campaign", render: (r) => <span className="font-medium text-navy-900">{r.name}</span> },
    { key: "sender", header: "Sender", render: (r) => <span className="font-mono text-[12px] text-navy-600">{r.sender}</span> },
    { key: "recipients", header: "Recipients", align: "right", render: (r) => <span className="tabular">{fmtInt(r.recipients)}</span> },
    { key: "scheduledAt", header: "Sends on", render: (r) => <span className="inline-flex items-center gap-2 text-navy-800"><CalendarClock size={14} className="text-navy-400" /> {fmtDateTime(r.scheduledAt)}</span> },
    { key: "status", header: "Status", render: () => <Badge status="scheduled" /> },
    { key: "id", header: "", sortable: false, align: "right", render: () => (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="ghost" aria-label="Edit schedule" icon={Pencil} onClick={() => toast.info("Edit schedule (demo)")} />
        <Button size="sm" variant="ghost" aria-label="Cancel schedule" icon={Trash2} onClick={() => toast.success("Schedule cancelled (demo)")} />
      </div>
    )},
  ];
  return (
    <>
      <PageHeader title="Scheduled messages" subtitle="Campaigns queued to send automatically."
        actions={<Button as={Link} to="/app/bulk-sms" icon={Plus}>Schedule campaign</Button>} />
      {rows.length ? <DataTable columns={columns} rows={rows} searchKeys={["name", "sender"]} />
        : <EmptyState icon={CalendarClock} title="Nothing scheduled" message="Scheduled campaigns will appear here." />}
    </>
  );
}

// ── Templates ───────────────────────────────────────────────────
export function Templates() {
  const toast = useToast();
  const loading = useMockLoad();
  const [items, setItems] = useState(TEMPLATES);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState({ name: "", category: "Transactional", body: "" });

  const openNew = () => { setEdit(null); setForm({ name: "", category: "Transactional", body: "" }); setOpen(true); };
  const openEdit = (t) => { setEdit(t); setForm(t); setOpen(true); };
  const save = () => {
    if (!form.name.trim() || !form.body.trim()) return toast.error("Name and body are required");
    if (edit) { setItems((x) => x.map((t) => t.id === edit.id ? { ...edit, ...form } : t)); toast.success("Template updated"); }
    else { setItems((x) => [{ id: `t${Date.now()}`, updated: new Date().toISOString(), ...form }, ...x]); toast.success("Template created"); }
    setOpen(false);
  };
  const remove = (id) => { setItems((x) => x.filter((t) => t.id !== id)); toast.success("Template deleted"); };

  return (
    <>
      <PageHeader title="Templates" subtitle="Reusable message content with personalization variables."
        actions={<Button icon={Plus} onClick={openNew}>New template</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="flex flex-col">
            <div className="flex items-start justify-between p-4">
              <div className="space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-20 rounded-full" /></div>
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="space-y-2 p-4"><Skeleton className="h-3" /><Skeleton className="h-3" /><Skeleton className="h-3 w-2/3" /></div>
          </Card>
        )) : items.map((t) => {
          const seg = smsSegments(t.body);
          return (
            <Card key={t.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3 p-4 pb-3">
                <div><p className="text-[15px] font-semibold text-navy-900">{t.name}</p><Badge tone="navy" className="mt-1.5">{t.category}</Badge></div>
                <div className="-mr-1 flex gap-0.5">
                  <button aria-label="Copy template" onClick={() => { navigator.clipboard?.writeText(t.body); toast.info("Copied"); }} className="rounded-lg p-1.5 text-navy-400 transition hover:bg-navy-50 hover:text-navy-800"><Copy size={15} /></button>
                  <button aria-label="Edit template" onClick={() => openEdit(t)} className="rounded-lg p-1.5 text-navy-400 transition hover:bg-navy-50 hover:text-navy-800"><Pencil size={15} /></button>
                  <button aria-label="Delete template" onClick={() => remove(t.id)} className="rounded-lg p-1.5 text-navy-400 transition hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="flex flex-1 flex-col px-4 pb-4">
                <div className="flex-1">
                  <p className="max-w-[92%] rounded-[16px] rounded-bl-[5px] bg-navy-100/80 px-3.5 py-2.5 text-[13.5px] leading-snug text-navy-800">
                    {t.body.split(/(\{[a-z_]+\})/g).map((bodyPart, partIndex) =>
                      /^\{[a-z_]+\}$/.test(bodyPart)
                        ? <span key={partIndex} className="rounded bg-white px-1 font-mono text-[12px] text-brand-700">{bodyPart}</span>
                        : <span key={partIndex}>{bodyPart}</span>)}
                  </p>
                </div>
                <p className="mt-4 flex gap-3 border-t border-line pt-3 text-[12px] text-navy-500">
                  <span>{seg.length} characters</span><span>{seg.segments} segment{seg.segments === 1 ? "" : "s"}</span><span className="ml-auto">Updated {relTime(t.updated)}</span>
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={edit ? "Edit template" : "New template"}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Save} onClick={save}>Save template</Button></>}>
        <div className="space-y-4">
          <Field label="Template name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{["Transactional", "Marketing", "Notification"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Message body" required><Composer value={form.body} onChange={(v) => setForm({ ...form, body: v })} variables /></Field>
        </div>
      </Modal>
    </>
  );
}

// ── Messaging overview ──────────────────────────────────────────
const MESSAGING_ACTIONS = [
  { to: "/app/quick-sms", icon: Send, title: "Quick SMS", detail: "Send to one person or a short list of numbers right now." },
  { to: "/app/bulk-sms", icon: Layers, title: "Bulk campaign", detail: "Pick contact groups, personalise the message and launch or schedule." },
  { to: "/app/templates", icon: FileText, title: "Templates", detail: "Keep approved wording for receipts, codes and reminders." },
  { to: "/app/scheduled", icon: CalendarClock, title: "Scheduled", detail: "See what is queued to go out and change it before it sends." },
];

export function MessagingOverview() {
  const deliveredCount = MESSAGES.filter((m) => m.status === "delivered").length;
  const latestCampaigns = CAMPAIGNS.filter((campaign) => campaign.status !== "draft").slice(0, 5);
  return (
    <>
      <PageHeader title="Messaging" subtitle="Everything you send, and how it is landing."
        actions={<><Button as={Link} to="/app/bulk-sms" variant="outline" icon={Layers}>New campaign</Button><Button as={Link} to="/app/quick-sms" icon={Send}>Quick SMS</Button></>} />
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Sent, last 30 days" value="1.28M" icon={Send} tone="brand" trend={8.4} />
        <StatCard label="Delivered" value={`${Math.round((deliveredCount / MESSAGES.length) * 100)}%`} icon={CheckCircle2} tone="green" trend={1.2} />
        <StatCard label="Pending" value={fmtInt(MESSAGES.filter((m) => m.status === "pending").length)} icon={Clock} tone="amber" />
        <StatCard label="Saved templates" value={TEMPLATES.length} icon={FileText} tone="navy" />
      </StatGroup>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Start something" subtitle="Pick the kind of send you need" />
          <div className="divide-y divide-line-soft border-t border-line">
            {MESSAGING_ACTIONS.map((action) => (
              <Link key={action.to} to={action.to} className="group flex items-start gap-4 px-5 py-4 transition hover:bg-surface-muted/60">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-night text-gold-300"><action.icon size={18} strokeWidth={1.8} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-navy-900">{action.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-navy-500">{action.detail}</span>
                </span>
                <ChevronRight size={16} className="mt-3 shrink-0 text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-navy-700" />
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Latest campaigns" subtitle="Delivery against each audience"
            action={<Button as={Link} to="/app/campaigns" size="sm" variant="ghost" iconRight={ChevronRight}>All campaigns</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {latestCampaigns.map((campaign) => (
              <div key={campaign.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 sm:grid-cols-[1fr_140px_auto]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-navy-900">{campaign.name}</p>
                  <p className="text-[12.5px] text-navy-500"><span className="tabular">{fmtInt(campaign.recipients)}</span> recipients</p>
                </div>
                <div className="col-span-2 row-start-2 flex items-center gap-2.5 sm:col-span-1 sm:row-start-auto">
                  <Progress value={campaign.deliveredPct} tone="green" className="flex-1" />
                  <span className="w-9 text-right text-xs text-navy-600 tabular">{campaign.deliveredPct}%</span>
                </div>
                <Badge status={campaign.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
