import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Send, Trash2, Eye, Layers, Users2, CheckCircle2, Clock, FileText, Plus, Variable,
  ChevronRight, ChevronLeft, CalendarClock, Megaphone, Save, Smartphone, Pencil, Copy, Upload, AlertTriangle,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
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
import { useWallet } from "../../lib/wallet.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useSystemConfig } from "../../lib/systemConfig.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { smsSegments, fmtInt, fmtGhs, fmtDate, fmtDateTime, relTime } from "../../lib/format";
import { sendSms } from "../../services/smsGateway";
import {
  SENDER_IDS, GROUPS, TEMPLATES, CAMPAIGNS, SCHEDULED, MESSAGES, COUNTRIES, ORG,
} from "../../data/mock";

function useApprovedSenders(uid) {
  const [list, setList] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(`nxb.${uid || "anon"}.senders.v1`) || "[]");
      if (Array.isArray(raw) && raw.length > 0) return raw.filter((s) => s.status === "approved");
    } catch { /* ignore */ }
    return SENDER_IDS.filter((s) => s.status === "approved");
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !uid) return;
    let alive = true;
    supabase
      .from("sender_ids")
      .select("id, name, status")
      .eq("user_id", uid)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!alive || !Array.isArray(data)) return;
        setList(data);
      });
    return () => { alive = false; };
  }, [uid]);

  return list;
}

// ── Reusable message composer card ──────────────────────────────
function Composer({ value, onChange, variables }) {
  const seg = smsSegments(value);
  const insert = (v) => onChange(`${value}${v}`);
  return (
    <div>
      <Textarea rows={6} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type your message…" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-navy-600">
        <div className="flex flex-wrap items-center gap-3">
          <span>{seg.length} chars</span>
          <span className="text-navy-300">|</span>
          <span>{seg.segments} segment{seg.segments === 1 ? "" : "s"}</span>
          <span className="text-navy-300">|</span>
          <span>{seg.perSegment - (seg.length % seg.perSegment || seg.perSegment)} left in segment</span>
          {seg.unicode && <Badge tone="amber">Unicode (70/segment)</Badge>}
        </div>
      </div>
      {variables && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-navy-600"><Variable size={13} /> Insert:</span>
          {["{name}", "{first_name}", "{amount}", "{code}", "{link}"].map((v) => (
            <button key={v} onClick={() => insert(v)} className="rounded-md bg-surface-sunken px-2 py-1 text-xs font-medium text-navy-700 hover:bg-[#e7ddd1]">{v}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function PhonePreview({ sender, message }) {
  return (
    <div className="mx-auto w-full max-w-[240px]">
      <div className="rounded-[2rem] border-[7px] border-navy-900 bg-navy-900 p-2 shadow-pop">
        <div className="rounded-[1.4rem] bg-surface-sunken p-3">
          <p className="mb-2 text-center text-[11px] font-semibold text-navy-700">{sender || "SENDER"}</p>
          <div className="min-h-[120px] rounded-2xl rounded-tl-sm bg-white p-3 text-[12px] leading-relaxed text-navy-800 shadow-sm">
            {message || <span className="text-navy-500">Your message preview appears here…</span>}
          </div>
          <p className="mt-1.5 text-right text-[11px] text-navy-600">now</p>
        </div>
      </div>
    </div>
  );
}

// ── Quick SMS ───────────────────────────────────────────────────
export function QuickSms() {
  const toast = useToast();
  const { user } = useAuth();
  const { config } = useSystemConfig();
  const savedSenders = useApprovedSenders(user?.id);
  const [dial, setDial] = useState("+233");
  const [recipients, setRecipients] = useState("");
  const [sender, setSender] = useState(() => savedSenders[0]?.name || config.sms_policy?.default_sender_id || "NexBridge");
  const [message, setMessage] = useState("");
  const [tplOpen, setTplOpen] = useState(false);

  const parsedRecipients = useMemo(() => {
    const cleanDial = dial.replace(/^\+/, "");
    return recipients
      .split(/[\n,]+/)
      .map((s) => s.replace(/\s+/g, "").trim())
      .filter(Boolean)
      .map((num) => {
        if (num.startsWith("+")) return num.slice(1);
        if (num.startsWith(cleanDial)) return num;
        if (num.startsWith("0")) return `${cleanDial}${num.slice(1)}`;
        return `${cleanDial}${num}`;
      });
  }, [recipients, dial]);

  const count = parsedRecipients.length;
  const seg = smsSegments(message);
  const segmentsTotal = count * seg.segments;
  const estGhs = Math.round(segmentsTotal * Number(config.sms_rate_ghs || 0.04) * 100) / 100;

  const [sending, setSending] = useState(false);
  const send = async () => {
    if (!sender.trim() || sender.trim().length < 2 || sender.trim().length > 11) {
      return toast.error("Sender ID must be 2–11 characters");
    }
    if (!count) return toast.error("Add at least one recipient");
    if (!message.trim()) return toast.error("Message cannot be empty");
    setSending(true);
    try {
      const res = await sendSms({
        recipients: parsedRecipients,
        from: sender.trim(),
        sms: message.trim(),
        unicode: seg.unicode ? "unicode" : "regular",
      });
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      const idNote = res?.messageId ? ` · ID ${res.messageId}` : "";
      toast.success(`Sent ${fmtInt(res?.sent ?? count)} message${(res?.sent ?? count) === 1 ? "" : "s"}${idNote}`);
      setRecipients("");
      setMessage("");
    } catch (err) {
      toast.error(err?.message || "Failed to send SMS");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader title="Quick SMS" subtitle="Send a live SMS to one or more recipients via TxtConnect."
        actions={<Button variant="outline" icon={FileText} onClick={() => setTplOpen(true)}>Use template</Button>} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardBody className="space-y-4">
              <Field label="Sender ID" hint="2–11 alphanumeric characters (registered TxtConnect sender name).">
                <Input value={sender} onChange={(e) => setSender(e.target.value)} maxLength={11} placeholder="NexBridge" />
                {savedSenders.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {savedSenders.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSender(s.name)}
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold transition ${sender === s.name ? "border-brand-500 bg-brand-50 text-brand-800" : "border-line bg-surface-muted text-navy-700 hover:border-brand-300"}`}
                      >
                        {s.name}
                      </button>
                    ))}
                    <Link to="/app/senders" className="ml-1 text-[11px] font-medium text-brand-600 hover:underline">Manage</Link>
                  </div>
                )}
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

        <div className="space-y-5">
          <Card><CardBody><PhonePreview sender={sender} message={message} /></CardBody></Card>
          <Card>
            <CardHeader title="Summary" />
            <CardBody className="space-y-2.5 text-sm">
              {[["Recipients", fmtInt(count)], ["Segments / msg", seg.segments], ["Encoding", seg.unicode ? "Unicode" : "GSM-7"], ["Est. cost (GHS)", fmtGhs(estGhs)]].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between"><span className="text-navy-600">{k}</span><span className="font-semibold text-navy-900">{v}</span></div>
              ))}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" disabled={sending} onClick={() => { setRecipients(""); setMessage(""); }}>Clear</Button>
                <Button className="flex-1" icon={Send} loading={sending} onClick={send}>{sending ? "Sending…" : "Send"}</Button>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="Choose a template" size="lg">
        <div className="grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => { setMessage(t.body); setTplOpen(false); toast.info("Template inserted"); }}
              className="rounded-xl border border-[#efe7dd] p-4 text-left hover:border-brand-300 hover:bg-brand-50/40">
              <div className="flex items-center justify-between"><span className="text-sm font-semibold text-navy-900">{t.name}</span><Badge tone="blue">{t.category}</Badge></div>
              <p className="mt-1.5 line-clamp-2 text-xs text-navy-600">{t.body}</p>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

// ── Bulk SMS (multi-step, live TxtConnect gateway) ──────────────
const STEPS = ["Audience", "Sender", "Compose", "Review"];
const SMS_RATE_GHS = 0.04;

function normalizeNumbers(rawText, dial) {
  const cleanDial = dial.replace(/^\+/, "");
  const tokens = rawText
    .split(/[\r\n,;]+/)
    .map((s) => s.replace(/[^\d+]/g, "").trim())
    .filter((s) => s.replace(/\D/g, "").length >= 7);
  const seen = new Set();
  const out = [];
  for (const num of tokens) {
    let norm = num;
    if (norm.startsWith("+")) norm = norm.slice(1);
    else if (norm.startsWith("0")) norm = `${cleanDial}${norm.slice(1)}`;
    else if (!norm.startsWith(cleanDial) && norm.length <= 10) norm = `${cleanDial}${norm}`;
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

export function BulkSms() {
  const toast = useToast();
  const { user } = useAuth();
  const { config } = useSystemConfig();
  const { cash } = useWallet();
  const savedSenders = useApprovedSenders(user?.id);
  const [step, setStep] = useState(0);
  const [dial, setDial] = useState("+233");
  const [rawNumbers, setRawNumbers] = useState("");
  const [uploadedName, setUploadedName] = useState("");
  const [sender, setSender] = useState(() => savedSenders[0]?.name || config.sms_policy?.default_sender_id || "NexBridge");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [launching, setLaunching] = useState(false);
  const [progress, setProgress] = useState({ sent: 0, failed: 0, total: 0 });

  const recipients = useMemo(() => normalizeNumbers(rawNumbers, dial), [rawNumbers, dial]);
  const audience = recipients.length;
  const seg = smsSegments(message);
  const smsRate = Number(config.sms_rate_ghs || SMS_RATE_GHS);
  const estGhs = Math.round(audience * seg.segments * smsRate * 100) / 100;
  const insufficient = estGhs > cash + 1e-9;

  const senderValid = sender.trim().length >= 2 && sender.trim().length <= 11;
  const canNext = [audience > 0, senderValid, message.trim().length > 0 && name.trim().length > 0, !insufficient][step];

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setUploadedName(file.name);
    setRawNumbers((prev) => (prev ? `${prev}\n${text}` : text));
    toast.success(`Loaded numbers from ${file.name}`);
    e.target.value = "";
  };

  const launch = async () => {
    if (!audience) return toast.error("Add at least one valid recipient number");
    if (!senderValid) return toast.error("Sender ID must be 2–11 characters");
    if (!message.trim()) return toast.error("Message cannot be empty");
    if (insufficient) return toast.error(`Insufficient GHS balance. Need ${fmtGhs(estGhs)}, have ${fmtGhs(cash)}.`);

    setLaunching(true);
    setProgress({ sent: 0, failed: 0, total: audience });

    let totalSent = 0;
    let totalFailed = 0;
    let lastError = null;

    try {
      const BATCH_SIZE = 100;
      for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const batch = recipients.slice(i, i + BATCH_SIZE);
        const res = await sendSms({
          recipients: batch,
          from: sender.trim(),
          sms: message.trim(),
          unicode: seg.unicode ? "unicode" : "regular",
        });
        if (res?.error && !res?.sent) {
          totalFailed += batch.length;
          lastError = res.error;
        } else {
          totalSent += Number(res?.sent ?? batch.length);
          totalFailed += Number(res?.failed ?? 0);
        }
        setProgress({ sent: totalSent, failed: totalFailed, total: audience });
      }

      if (totalSent > 0) {
        toast.success(
          `Campaign "${name.trim()}" sent to ${fmtInt(totalSent)} recipient${totalSent === 1 ? "" : "s"}${totalFailed ? ` (${fmtInt(totalFailed)} failed)` : ""}`
        );
        setStep(0);
        setRawNumbers("");
        setUploadedName("");
        setName("");
        setMessage("");
      } else {
        toast.error(lastError || "Campaign failed to send");
      }
    } catch (err) {
      toast.error(err?.message || "Failed to launch campaign");
    } finally {
      setLaunching(false);
    }
  };

  return (
    <>
      <PageHeader title="Bulk SMS" subtitle="Upload or paste recipients and send live campaigns via TxtConnect." />
      {/* Stepper */}
      <div className="mb-6 flex items-center">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex items-center gap-2">
              <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${i < step ? "bg-brand-600 text-white" : i === step ? "bg-brand-600 text-white ring-4 ring-brand-100" : "bg-surface-sunken text-navy-600"}`}>
                {i < step ? <CheckCircle2 size={16} /> : i + 1}
              </span>
              <span className={`hidden text-sm font-medium sm:block ${i <= step ? "text-navy-900" : "text-navy-500"}`}>{s}</span>
            </div>
            {i < STEPS.length - 1 && <div className={`mx-3 h-0.5 flex-1 rounded ${i < step ? "bg-brand-500" : "bg-surface-sunken"}`} />}
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardBody>
              {step === 0 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-navy-900">Build your recipient list</h3>
                      <p className="text-xs text-navy-500">Paste numbers separated by commas or new lines, or import a CSV/TXT file. Duplicates are removed automatically.</p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 shadow-card hover:bg-surface-muted">
                      <Upload size={14} /> Upload CSV / TXT
                      <input type="file" accept=".csv,.txt" onChange={handleFile} className="hidden" />
                    </label>
                  </div>
                  <Field label="Default country dial code">
                    <Select value={dial} onChange={(e) => setDial(e.target.value)} className="sm:w-56">
                      {COUNTRIES.map((c) => <option key={c.code} value={c.dial}>{c.name} ({c.dial})</option>)}
                    </Select>
                  </Field>
                  <Field label="Recipient phone numbers" required hint={uploadedName ? `Imported from ${uploadedName} · ${fmtInt(audience)} unique numbers ready` : `${fmtInt(audience)} unique valid number${audience === 1 ? "" : "s"} detected`}>
                    <Textarea
                      rows={6}
                      value={rawNumbers}
                      onChange={(e) => setRawNumbers(e.target.value)}
                      placeholder={"0244112233\n0201234567\n+233551234567"}
                    />
                  </Field>
                  {audience > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface-muted p-3">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Preview:</span>
                      {recipients.slice(0, 6).map((num) => (
                        <span key={num} className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-navy-700 ring-1 ring-line">+{num}</span>
                      ))}
                      {audience > 6 && <span className="text-xs text-navy-500">+{fmtInt(audience - 6)} more</span>}
                    </div>
                  )}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-navy-900">Choose your Sender ID</h3>
                  <Field label="Sender ID" required hint="2–11 alphanumeric characters (registered TxtConnect sender name).">
                    <Input value={sender} onChange={(e) => setSender(e.target.value)} maxLength={11} placeholder="NexBridge" />
                  </Field>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-navy-500">
                        {savedSenders.length > 0 ? "Or pick a saved sender ID:" : "No saved sender IDs yet."}
                      </p>
                      <Link to="/app/senders" className="text-xs font-semibold text-brand-600 hover:underline">
                        Manage Sender IDs
                      </Link>
                    </div>
                    {savedSenders.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {savedSenders.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSender(s.name)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${sender === s.name ? "border-brand-500 bg-brand-50 text-brand-800" : "border-line bg-white text-navy-700 hover:bg-surface-muted"}`}
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <Field label="Campaign name" required>
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekend Promo" />
                  </Field>
                  <Field label="Message" required>
                    <Composer value={message} onChange={setMessage} variables />
                  </Field>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-navy-900">Review &amp; launch campaign</h3>
                  <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-surface-sunken text-sm sm:grid-cols-2">
                    {[
                      ["Campaign", name || "Not set"],
                      ["Sender ID", sender],
                      ["Unique recipients", fmtInt(audience)],
                      ["Segments / msg", `${seg.segments} (${seg.unicode ? "Unicode" : "GSM-7"})`],
                      ["Estimated cost", fmtGhs(estGhs)],
                      ["GHS wallet balance", fmtGhs(cash)],
                    ].map(([k, v]) => (
                      <div key={k} className="bg-white px-4 py-3">
                        <dt className="text-xs text-navy-600">{k}</dt>
                        <dd className="mt-0.5 font-medium text-navy-900">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="rounded-xl bg-surface-muted p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-navy-500">Message</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-navy-800">{message || "No message yet"}</p>
                  </div>
                  {insufficient && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                      <span>
                        Insufficient GHS wallet balance ({fmtGhs(cash)} available, {fmtGhs(estGhs)} needed).{" "}
                        <Link to="/app/wallet" className="font-semibold underline">Top up wallet</Link>
                      </span>
                    </div>
                  )}
                  {launching && progress.total > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex justify-between text-xs font-medium text-navy-700">
                        <span>Sending live batches…</span>
                        <span className="font-mono">{fmtInt(progress.sent + progress.failed)} / {fmtInt(progress.total)}</span>
                      </div>
                      <Progress value={Math.round(((progress.sent + progress.failed) / progress.total) * 100)} tone="green" />
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
                <Button variant="ghost" icon={ChevronLeft} disabled={step === 0 || launching} onClick={() => setStep((s) => s - 1)}>Back</Button>
                {step < 3 ? (
                  <Button icon={ChevronRight} disabled={!canNext} onClick={() => setStep((s) => s + 1)}>Continue</Button>
                ) : (
                  <Button icon={Send} loading={launching} disabled={insufficient} onClick={launch}>
                    {launching ? "Sending campaign…" : `Send to ${fmtInt(audience)} recipient${audience === 1 ? "" : "s"}`}
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card><CardBody><PhonePreview sender={sender} message={message} /></CardBody></Card>
          <Card>
            <CardHeader title="Cost estimate" />
            <CardBody className="space-y-2.5 text-sm">
              {[
                ["Unique recipients", fmtInt(audience)],
                ["Segments / msg", seg.segments],
                ["Rate / segment", fmtGhs(SMS_RATE_GHS)],
                ["Estimated cost", fmtGhs(estGhs)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-navy-600">{k}</span>
                  <span className="font-mono font-semibold text-navy-900">{v}</span>
                </div>
              ))}
              <div className={`mt-2 rounded-lg p-3 text-xs ${insufficient ? "bg-red-50 text-red-700" : "bg-brand-50 text-brand-700"}`}>
                {insufficient
                  ? `Need ${fmtGhs(estGhs - cash)} more in your GHS wallet.`
                  : `Balance after send: ${fmtGhs(Math.max(0, cash - estGhs))}`}
              </div>
            </CardBody>
          </Card>
        </div>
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
    { key: "name", header: "Campaign", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="text-xs text-navy-600">{r.sender} &middot; {fmtDate(r.created)}</p></div> },
    { key: "recipients", header: "Recipients", align: "right", render: (r) => fmtInt(r.recipients) },
    { key: "deliveredPct", header: "Delivered", render: (r) => <div className="flex items-center gap-2"><Progress value={r.deliveredPct} tone="green" className="w-20" /><span className="text-xs text-navy-600">{r.deliveredPct}%</span></div> },
    { key: "failed", header: "Failed", align: "right", render: (r) => <span className="text-red-600">{fmtInt(r.failed)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => <Button size="sm" variant="ghost" icon={Eye} onClick={() => setDetail(r)}>View</Button> },
  ];

  return (
    <>
      <PageHeader title="Campaigns" subtitle="Monitor and manage your bulk messaging campaigns."
        actions={<Button as={Link} to="/app/bulk-sms" icon={Plus}>New campaign</Button>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <StatCard label="Total campaigns" value={CAMPAIGNS.length} icon={Megaphone} tone="brand" />
        <StatCard label="Completed" value={counts("completed")} icon={CheckCircle2} tone="green" />
        <StatCard label="Scheduled" value={counts("scheduled")} icon={CalendarClock} tone="amber" />
        <StatCard label="Drafts" value={counts("draft")} icon={FileText} tone="navy" />
      </div>
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[
        { id: "all", label: "All", count: CAMPAIGNS.length }, { id: "completed", label: "Completed", count: counts("completed") },
        { id: "scheduled", label: "Scheduled", count: counts("scheduled") }, { id: "processing", label: "Processing", count: counts("processing") },
        { id: "draft", label: "Drafts", count: counts("draft") }, { id: "cancelled", label: "Cancelled", count: counts("cancelled") },
      ]} />
      <DataTable columns={columns} rows={filtered} searchKeys={["name", "sender", "status"]} emptyIcon={Megaphone} emptyTitle="No campaigns here" />

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name} subtitle={`Sender ${detail?.sender}`} size="lg"
        footer={<><Button variant="outline" onClick={() => toast.success("Report exported")}>Export report</Button><Button onClick={() => setDetail(null)}>Close</Button></>}>
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Recipients", fmtInt(detail.recipients)], ["Delivered", fmtInt(detail.delivered)], ["Failed", fmtInt(detail.failed)], ["Pending", fmtInt(detail.pending)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-muted p-3"><p className="text-xs text-navy-600">{k}</p><p className="mt-1 text-lg font-bold text-navy-900">{v}</p></div>
              ))}
            </div>
            <div><div className="mb-1 flex justify-between text-sm"><span className="text-navy-600">Delivery rate</span><span className="font-semibold">{detail.deliveredPct}%</span></div><Progress value={detail.deliveredPct} tone="green" /></div>
            <div className="flex items-center justify-between rounded-xl border border-[#efe7dd] p-3 text-sm"><span className="text-navy-600">Status</span><Badge status={detail.status} /></div>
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
    { key: "sender", header: "Sender" },
    { key: "recipients", header: "Recipients", align: "right", render: (r) => fmtInt(r.recipients) },
    { key: "scheduledAt", header: "Scheduled for", render: (r) => <span className="inline-flex items-center gap-1.5 text-navy-800"><CalendarClock size={14} className="text-amber-500" /> {fmtDateTime(r.scheduledAt)}</span> },
    { key: "status", header: "Status", render: () => <Badge status="scheduled" /> },
    { key: "id", header: "", sortable: false, align: "right", render: () => (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="ghost" aria-label="Edit schedule" icon={Pencil} onClick={() => toast.info("Edit schedule")} />
        <Button size="sm" variant="ghost" aria-label="Cancel schedule" icon={Trash2} onClick={() => toast.success("Schedule cancelled")} />
      </div>
    )},
  ];
  return (
    <>
      <PageHeader title="Scheduled Messages" subtitle="Campaigns queued to send automatically."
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
      <PageHeader title="Message Templates" subtitle="Reusable message content with personalization variables."
        actions={<Button icon={Plus} onClick={openNew}>New template</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="flex flex-col">
            <div className="flex items-start justify-between border-b border-[#f3ece3] p-4">
              <div className="space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-20 rounded-full" /></div>
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="space-y-2 p-4"><Skeleton className="h-3" /><Skeleton className="h-3" /><Skeleton className="h-3 w-2/3" /></div>
          </Card>
        )) : items.map((t) => {
          const seg = smsSegments(t.body);
          return (
            <Card key={t.id} className="flex flex-col">
              <div className="flex items-start justify-between border-b border-[#f3ece3] p-4">
                <div><p className="text-sm font-semibold text-navy-900">{t.name}</p><Badge tone="blue" className="mt-1">{t.category}</Badge></div>
                <div className="flex gap-1">
                  <button aria-label="Copy template" onClick={() => { navigator.clipboard?.writeText(t.body); toast.info("Copied"); }} className="rounded-lg p-1.5 text-navy-500 hover:bg-surface-sunken hover:text-navy-700"><Copy size={15} /></button>
                  <button aria-label="Edit template" onClick={() => openEdit(t)} className="rounded-lg p-1.5 text-navy-500 hover:bg-surface-sunken hover:text-navy-700"><Pencil size={15} /></button>
                  <button aria-label="Delete template" onClick={() => remove(t.id)} className="rounded-lg p-1.5 text-navy-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="flex-1 text-sm text-navy-700">{t.body}</p>
                <p className="mt-3 text-xs text-navy-500">{seg.length} chars &middot; {seg.segments} segment{seg.segments === 1 ? "" : "s"} &middot; updated {relTime(t.updated)}</p>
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
export function MessagingOverview() {
  const delivered = MESSAGES.filter((m) => m.status === "delivered").length;
  return (
    <>
      <PageHeader title="Messaging" subtitle="Your messaging activity at a glance."
        actions={<><Button as={Link} to="/app/bulk-sms" variant="outline" icon={Layers}>Bulk SMS</Button><Button as={Link} to="/app/quick-sms" icon={Send}>Quick SMS</Button></>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Sent (30d)" value="1.28M" icon={Send} tone="brand" trend={8.4} />
        <StatCard label="Delivered" value={`${Math.round((delivered / MESSAGES.length) * 100)}%`} icon={CheckCircle2} tone="green" trend={1.2} />
        <StatCard label="Pending" value={fmtInt(MESSAGES.filter((m) => m.status === "pending").length)} icon={Clock} tone="amber" />
        <StatCard label="Templates" value={TEMPLATES.length} icon={FileText} tone="navy" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        {[
          { to: "/app/quick-sms", icon: Send, t: "Quick SMS", d: "Send to one or many recipients instantly." },
          { to: "/app/bulk-sms", icon: Layers, t: "Bulk SMS", d: "Run a personalized campaign to contact groups." },
          { to: "/app/templates", icon: FileText, t: "Templates", d: "Manage reusable message content." },
        ].map((c) => (
          <Link key={c.to} to={c.to}><Card className="h-full p-6 transition hover:border-brand-300 hover:shadow-pop">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600"><c.icon size={21} /></span>
            <h3 className="mt-4 flex items-center gap-1 text-base font-semibold text-navy-900">{c.t} <ChevronRight size={16} className="text-navy-500" /></h3>
            <p className="mt-1 text-sm text-navy-600">{c.d}</p>
          </Card></Link>
        ))}
      </div>
    </>
  );
}
