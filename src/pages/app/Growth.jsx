// Growth / SMM reseller pages — New order, My orders, Refills.
// All data flows through src/services/provider.js (mock today, backend later).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search, TrendingUp, RefreshCw, RotateCcw, XCircle, CheckCircle2, Wallet, AlertTriangle,
  ListOrdered, Repeat, ShoppingBag, Droplets, Info, ArrowRight,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Progress from "../../components/ui/Progress";
import Tabs from "../../components/ui/Tabs";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import Skeleton from "../../components/ui/Skeleton";
import { Field, Input, Textarea, Toggle } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { cn } from "../../lib/cn";
import { fmtGhs, fmtInt, fmtDateTime, relTime } from "../../lib/format";
import { useWallet } from "../../lib/wallet.jsx";
import {
  smm, applyMarkup, getMarkup, quoteSmm, isServiceEnabled, useResellerSettings, useHistory,
} from "../../services/provider";
import { TYPE_FIELDS, SMM_CATEGORIES } from "../../data/resellerMock";

const lines = (v) => String(v ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const isPackage = (t) => t === "Package" || t === "Custom Comments Package";
const LINE_COUNT_FIELD = { "Custom Comments": "comments", "Custom Comments Package": "comments", "Mentions Custom List": "usernames" };
const fieldsFor = (svc) => (svc ? TYPE_FIELDS[svc.type] || TYPE_FIELDS.Default : []);
const fmtRate = (n) => `GHS ${Number(n).toFixed(Number(n) < 1 ? 4 : 2)}`;

const FIELD_META = {
  link: { label: "Link", placeholder: "https://instagram.com/yourpage", hint: "Public profile, post or video URL. Make sure the account is not private." },
  username: { label: "Username", placeholder: "@username", hint: "Target username, without spaces." },
  hashtag: { label: "Hashtag", placeholder: "#ghana", hint: "One hashtag." },
  hashtags: { label: "Hashtags", placeholder: "#ghana #accra", hint: "Space or newline separated." },
  media: { label: "Media URL", placeholder: "https://instagram.com/p/…", hint: "Post whose likers should be mentioned." },
  answer_number: { label: "Answer number", placeholder: "1", hint: "Which poll option receives the votes (1 = first answer)." },
  groups: { label: "Groups", placeholder: "One group URL per line", hint: "Source groups to invite from, one per line." },
  comments: { label: "Comments", placeholder: "Great post! 🔥\nLove this\nSo inspiring", hint: "One comment per line — quantity equals the number of lines." },
  usernames: { label: "Usernames", placeholder: "kofi_mensah\nama.serwaa\nnb_official", hint: "One username per line." },
};

/* ───────────────────────────── New order ───────────────────────────── */
export function NewOrder() {
  useResellerSettings(); // re-render when markup / enabled services change
  const toast = useToast();
  const { cash, debit, credit } = useWallet();
  const [services, setServices] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [svcId, setSvcId] = useState(null);
  const [form, setForm] = useState({});
  const [drip, setDrip] = useState(false);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(null);

  const loadServices = () => {
    setServices(null); setLoadError(null);
    smm.services().then((res) => {
      if (res?.error) { setLoadError(res.error); setServices([]); } else setServices(res);
    });
  };
  useEffect(loadServices, []);

  const available = useMemo(() => (services || []).filter((s) => isServiceEnabled(s.service)), [services]);
  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return available.filter((x) => (cat === "All" || x.category === cat)
      && (!s || x.name.toLowerCase().includes(s) || String(x.service).includes(s) || x.type.toLowerCase().includes(s)));
  }, [available, cat, q]);
  const svc = available.find((s) => s.service === svcId) || null;
  const fields = fieldsFor(svc);
  const countField = svc ? LINE_COUNT_FIELD[svc.type] : null;
  const pkg = svc ? isPackage(svc.type) : false;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const pick = (s) => { setSvcId(s.service); setForm({}); setDrip(false); setTouched(false); setPlaced(null); };

  const quantity = !svc ? 0 : countField ? lines(form[countField]).length : pkg ? 1 : Number(form.quantity) || 0;
  const runs = drip ? Number(form.runs) || 0 : 1;
  const { sell } = quoteSmm(svc, quantity, drip ? Math.max(1, runs) : 1);
  const sellRate = svc ? applyMarkup(svc.rate, getMarkup(svc.category)) : 0;
  const insufficient = svc && sell > cash + 1e-9;

  const errors = useMemo(() => {
    const e = {};
    if (!svc) return e;
    for (const f of fields) {
      if (f === "quantity") continue;
      if (FIELD_META[f] && !String(form[f] ?? "").trim()) e[f] = `${FIELD_META[f].label} is required`;
    }
    if (form.link && fields.includes("link") && !/^https?:\/\/\S+\.\S+/.test(String(form.link).trim())) e.link = "Enter a full URL starting with https://";
    if (fields.includes("answer_number") && form.answer_number && !(Number(form.answer_number) >= 1)) e.answer_number = "Must be 1 or higher";
    if (!pkg) {
      const key = countField || "quantity";
      if (!quantity) e[key] = e[key] || (countField ? `Add at least ${svc.min} lines` : "Quantity is required");
      else if (quantity < Number(svc.min)) e[key] = `Minimum is ${fmtInt(svc.min)}${countField ? " lines" : ""}`;
      else if (quantity > Number(svc.max)) e[key] = `Maximum is ${fmtInt(svc.max)}${countField ? " lines" : ""}`;
    }
    if (drip) {
      if (!(runs >= 2)) e.runs = "At least 2 runs";
      if (!(Number(form.interval) >= 1)) e.interval = "Interval in minutes (≥ 1)";
    }
    return e;
  }, [svc, fields, form, quantity, pkg, countField, drip, runs]);
  const valid = svc && Object.keys(errors).length === 0;
  const err = (k) => (touched || form[k] ? errors[k] : undefined);

  async function submit(ev) {
    ev.preventDefault();
    setTouched(true);
    if (!valid) return;
    if (insufficient) { toast.error(`Insufficient balance — you need ${fmtGhs(sell - cash)} more.`); return; }
    const memo = `SMM order · ${svc.name}`;
    if (!debit(sell, memo)) { toast.error("Insufficient balance. Top up your cash wallet to continue."); return; }
    setSubmitting(true);
    const params = { service: svc.service };
    for (const f of fields) if (f !== "quantity" && form[f] != null) params[f] = String(form[f]).trim();
    if (!pkg) params.quantity = quantity;
    if (drip) { params.runs = runs; params.interval = Number(form.interval); }
    const res = await smm.add(params);
    setSubmitting(false);
    if (res?.error) {
      credit(sell, `Reversal · ${svc.name} (${res.error})`);
      toast.error(`Order failed: ${res.error}. Your wallet was not charged.`);
      return;
    }
    setPlaced({ order: res.order, name: svc.name, charge: sell, quantity: quantity * (drip ? runs : 1) });
    toast.success(`Order #${res.order} placed — ${fmtGhs(sell)} charged.`);
    setForm({}); setDrip(false); setTouched(false);
  }

  return (
    <>
      <PageHeader title="New order" subtitle="Grow followers, likes, views and more across every major network."
        actions={<Button as={Link} to="/app/growth/orders" variant="outline" icon={ListOrdered}>My orders</Button>} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {/* Service picker */}
          <Card>
            <CardHeader title="1 · Choose a service" subtitle="Prices are per 1,000 units and include all fees." />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {["All", ...SMM_CATEGORIES].map((c) => (
                  <button key={c} type="button" onClick={() => setCat(c)}
                    className={cn("rounded-full px-3 py-1.5 text-xs font-semibold transition",
                      cat === c ? "bg-brand-600 text-white shadow-sm" : "bg-surface-sunken text-navy-700 hover:bg-brand-50 hover:text-brand-700")}>
                    {c}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-500" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services, e.g. followers, views, 101…"
                  aria-label="Search services" className="nb-input pl-9" />
              </div>

              <div className="nb-scroll max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {services === null ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="rounded-xl border border-[#f3ece3] p-3.5">
                      <Skeleton className="h-4 w-3/5" />
                      <div className="mt-2 flex gap-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-3 w-24" /><Skeleton className="h-3 w-14" /></div>
                    </div>
                  ))
                ) : loadError ? (
                  <EmptyState icon={AlertTriangle} title="Couldn't load services" message={loadError}
                    action={<Button size="sm" variant="outline" icon={RefreshCw} onClick={loadServices}>Retry</Button>} />
                ) : visible.length === 0 ? (
                  <EmptyState icon={Search} title="No services match" message="Try another category or search term." />
                ) : visible.map((s) => {
                  const active = s.service === svcId;
                  return (
                    <button key={s.service} type="button" onClick={() => pick(s)}
                      className={cn("w-full rounded-xl border p-3.5 text-left transition",
                        active ? "border-brand-400 bg-brand-50/60 ring-2 ring-brand-200" : "border-[#f3ece3] hover:border-brand-200 hover:bg-surface-muted")}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-navy-900"><span className="mr-1.5 text-navy-500">#{s.service}</span>{s.name}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-navy-600">
                            <span>{s.category}</span><span aria-hidden>·</span>
                            <span>Min {fmtInt(s.min)} / Max {fmtInt(s.max)}</span>
                            {s.type !== "Default" && <Badge tone="navy">{s.type}</Badge>}
                            {s.refill && <Badge tone="green">Refill</Badge>}
                            {s.cancel && <Badge tone="gray">Cancel</Badge>}
                            {s.dripfeed && <Badge tone="blue">Drip-feed</Badge>}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold text-navy-900">{fmtRate(applyMarkup(s.rate, getMarkup(s.category)))}</p>
                          <p className="text-[11px] text-navy-500">{isPackage(s.type) ? "per package" : "per 1,000"}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          {/* Order form */}
          <Card>
            <CardHeader title="2 · Order details" subtitle={svc ? `${svc.name} · ${svc.type}` : "Pick a service above to continue."} />
            <CardBody>
              {!svc ? (
                <EmptyState icon={ShoppingBag} title="No service selected" message="Choose a service to see the fields it needs." className="py-10" />
              ) : (
                <form id="smm-order" onSubmit={submit} className="space-y-4" noValidate>
                  {fields.filter((f) => FIELD_META[f] && f !== "comments" && f !== "usernames" && f !== "groups").map((f) => (
                    <Field key={f} label={FIELD_META[f].label} required hint={FIELD_META[f].hint} error={err(f)}>
                      <Input value={form[f] ?? ""} onChange={set(f)} placeholder={FIELD_META[f].placeholder}
                        type={f === "answer_number" ? "number" : "text"} min={f === "answer_number" ? 1 : undefined} />
                    </Field>
                  ))}

                  {fields.filter((f) => f === "comments" || f === "usernames" || f === "groups").map((f) => (
                    <Field key={f} label={FIELD_META[f].label} required error={err(f)}
                      hint={f === countField ? `${FIELD_META[f].hint} ${lines(form[f]).length} line(s) · min ${svc.min}, max ${fmtInt(svc.max)}.` : FIELD_META[f].hint}>
                      <Textarea rows={6} value={form[f] ?? ""} onChange={set(f)} placeholder={FIELD_META[f].placeholder} />
                    </Field>
                  ))}

                  {!pkg && (
                    <Field label={drip ? "Quantity per run" : "Quantity"} required error={countField ? undefined : err("quantity")}
                      hint={countField ? "Set automatically from the number of lines above." : `Min ${fmtInt(svc.min)} · Max ${fmtInt(svc.max)}`}>
                      <Input type="number" inputMode="numeric" min={svc.min} max={svc.max} value={countField ? quantity || "" : form.quantity ?? ""}
                        onChange={set("quantity")} readOnly={!!countField} placeholder={String(svc.min)}
                        className={countField ? "bg-surface-muted" : undefined} />
                    </Field>
                  )}
                  {pkg && (
                    <p className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2.5 text-sm text-navy-700"><Info size={15} className="text-brand-600" />This is a fixed package — one order delivers the full bundle.</p>
                  )}

                  {svc.dripfeed && !pkg && (
                    <div className="rounded-xl border border-[#f3ece3] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-navy-900"><Droplets size={15} className="text-brand-600" />Drip-feed</p>
                          <p className="text-xs text-navy-600">Deliver in several runs for a more natural growth curve.</p>
                        </div>
                        <Toggle checked={drip} onChange={setDrip} label="Enable drip-feed" />
                      </div>
                      {drip && (
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <Field label="Runs" required error={err("runs")} hint="How many times to deliver the quantity.">
                            <Input type="number" min={2} value={form.runs ?? ""} onChange={set("runs")} placeholder="5" />
                          </Field>
                          <Field label="Interval (minutes)" required error={err("interval")} hint="Time between runs.">
                            <Input type="number" min={1} value={form.interval ?? ""} onChange={set("interval")} placeholder="30" />
                          </Field>
                          {runs >= 2 && quantity > 0 && (
                            <p className="text-xs text-navy-600 sm:col-span-2">Total delivered: <b className="text-navy-900">{fmtInt(quantity * runs)}</b> over ~{fmtInt((runs - 1) * (Number(form.interval) || 0))} min.</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </form>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Summary */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          {placed && (
            <Card className="border-emerald-200">
              <CardBody>
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={20} /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy-900">Order placed</p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-navy-900">#{placed.order}</p>
                    <p className="mt-1 text-xs text-navy-600">{placed.name} · {fmtInt(placed.quantity)} units · {fmtGhs(placed.charge)} charged</p>
                    <Button as={Link} to="/app/growth/orders" size="sm" variant="subtle" className="mt-3" icon={ArrowRight}>Track in My orders</Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Order summary" />
            <CardBody className="space-y-3 text-sm">
              <Row label="Service" value={svc ? `#${svc.service}` : "—"} />
              <Row label={pkg ? "Price per package" : "Rate per 1,000"} value={svc ? fmtRate(sellRate) : "—"} />
              <Row label="Quantity" value={svc ? (pkg ? "1 package" : fmtInt(quantity)) : "—"} />
              {drip && <Row label="Runs" value={runs || "—"} />}
              <div className="border-t border-[#f3ece3] pt-3">
                <div className="flex items-end justify-between">
                  <span className="text-navy-600">Charge</span>
                  <span className="font-display text-2xl font-bold text-navy-900">{fmtGhs(sell)}</span>
                </div>
              </div>
              <div className="rounded-xl bg-surface-muted p-3">
                <Row label={<span className="inline-flex items-center gap-1.5"><Wallet size={14} />Cash balance</span>} value={fmtGhs(cash)} />
                {svc && sell > 0 && <Row className="mt-1.5" label="After order" value={<span className={insufficient ? "text-red-600" : undefined}>{fmtGhs(cash - sell)}</span>} />}
              </div>
              {insufficient && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>Insufficient balance — you need {fmtGhs(sell - cash)} more. <Link to="/app/wallet" className="font-semibold underline">Top up cash</Link></span>
                </div>
              )}
              <Button type="submit" form="smm-order" className="w-full" size="lg" loading={submitting}
                disabled={!svc || insufficient || (touched && !valid)} icon={TrendingUp}>
                {submitting ? "Placing order…" : svc ? `Place order · ${fmtGhs(sell)}` : "Place order"}
              </Button>
              <p className="text-center text-xs text-navy-500">Charged from your GHS cash wallet. Partial or canceled orders are refunded automatically.</p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value, className }) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <span className="text-navy-600">{label}</span>
      <span className="font-semibold text-navy-900">{value}</span>
    </div>
  );
}

/* ───────────────────────────── My orders ───────────────────────────── */
const ORDER_TABS = ["All", "Pending", "In progress", "Completed", "Partial", "Canceled"];
const ACTIVE = (s) => s === "Pending" || s === "In progress";

export function Orders() {
  const toast = useToast();
  const history = useHistory("smm");
  const [ready, setReady] = useState(false);
  const [services, setServices] = useState([]);
  const [tab, setTab] = useState("All");
  const [selected, setSelected] = useState(() => new Set());
  const [busy, setBusy] = useState(null); // "refresh" | "refill" | "cancel"
  const [checked, setChecked] = useState({}); // order → { at, error? }
  const [results, setResults] = useState(null); // { title, items: [{order, ok, msg}] }
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    let live = true;
    smm.services().then((res) => { if (!live) return; if (Array.isArray(res)) setServices(res); setReady(true); });
    return () => { live = false; };
  }, []);
  const svcMap = useMemo(() => Object.fromEntries(services.map((s) => [s.service, s])), [services]);

  const rows = useMemo(() => history.map((o) => {
    const total = (o.quantity || 0) * (o.runs || 1);
    const remains = Number(o.remains) || 0;
    const done = o.status === "Completed" ? total : Math.max(0, total - remains);
    const refunded = (o.status === "Partial" || o.status === "Canceled") && total ? Math.round(((o.sell * remains) / total) * 100) / 100 : 0;
    return { ...o, id: o.order, total, remains, progress: total ? (done / total) * 100 : 0, refunded };
  }), [history]);
  const shown = tab === "All" ? rows : rows.filter((r) => r.status === tab);
  const counts = useMemo(() => Object.fromEntries(ORDER_TABS.map((t) => [t, t === "All" ? rows.length : rows.filter((r) => r.status === t).length])), [rows]);

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allShownSelected = shown.length > 0 && shown.every((r) => selected.has(r.order));
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s);
    if (allShownSelected) shown.forEach((r) => n.delete(r.order)); else shown.slice(0, 100).forEach((r) => n.add(r.order));
    return n;
  });
  const selIds = [...selected].filter((id) => rows.some((r) => r.order === id));

  async function refresh() {
    const ids = (selIds.length ? selIds : shown.map((r) => r.order)).slice(0, 100);
    if (!ids.length) return;
    setBusy("refresh");
    const res = await smm.statusMany(ids);
    setBusy(null);
    if (res?.error) { toast.error(res.error); return; }
    const at = Date.now();
    const next = {};
    let errs = 0;
    for (const [id, v] of Object.entries(res)) { next[id] = { at, error: v.error }; if (v.error) errs++; }
    setChecked((c) => ({ ...c, ...next }));
    const n = Object.keys(res).length;
    errs ? toast.error(`Refreshed ${n - errs} of ${n} orders · ${errs} error(s)`) : toast.success(`Status refreshed for ${n} order${n === 1 ? "" : "s"}${!selIds.length && shown.length > 100 ? " (first 100)" : ""}.`);
  }

  async function refill(ids) {
    if (!ids.length) return;
    setBusy("refill");
    const res = await smm.refill(ids);
    setBusy(null);
    if (!Array.isArray(res)) { toast.error(res?.error || "Refill failed"); return; }
    const items = res.map((r) => (r.refill && typeof r.refill === "object"
      ? { order: r.order, ok: false, msg: r.refill.error }
      : { order: r.order, ok: true, msg: `Refill #${r.refill} requested` }));
    finish("Refill results", items);
  }

  async function cancel() {
    const ids = selIds;
    if (!ids.length) return;
    setBusy("cancel");
    const res = await smm.cancel(ids);
    setBusy(null);
    if (!Array.isArray(res)) { toast.error(res?.error || "Cancel failed"); return; }
    const items = res.map((r) => {
      if (r.cancel && typeof r.cancel === "object") return { order: r.order, ok: false, msg: r.cancel.error };
      return { order: r.order, ok: true, msg: "Canceled — unused balance refunded to your wallet" };
    });
    finish("Cancel results", items);
  }

  function finish(title, items) {
    const ok = items.filter((i) => i.ok).length;
    if (items.length === 1) {
      const i = items[0];
      i.ok ? toast.success(`#${i.order}: ${i.msg}`) : toast.error(`#${i.order}: ${i.msg}`);
    } else {
      setResults({ title, items });
      if (ok) toast.success(`${ok} of ${items.length} succeeded`);
    }
    setSelected(new Set());
  }

  const columns = [
    {
      key: "_sel", sortable: false, className: "w-10",
      header: <input type="checkbox" aria-label="Select all visible orders" checked={allShownSelected} onChange={toggleAll} className="h-4 w-4 accent-brand-600" />,
      render: (r) => <input type="checkbox" aria-label={`Select order ${r.order}`} checked={selected.has(r.order)} onChange={() => toggle(r.order)} className="h-4 w-4 accent-brand-600" />,
    },
    {
      key: "order", header: "Order",
      render: (r) => (
        <div>
          <p className="font-semibold text-navy-900">#{r.order}</p>
          <p className="text-xs text-navy-500" title={fmtDateTime(r.created_at)}>{relTime(r.created_at)}</p>
        </div>
      ),
    },
    {
      key: "name", header: "Service",
      render: (r) => (
        <div className="max-w-[260px]">
          <p className="truncate font-medium text-navy-900" title={r.name}>{r.name}</p>
          <a href={r.link} target="_blank" rel="noreferrer" className="block truncate text-xs text-navy-500 hover:text-brand-700" title={r.link}>{r.link}</a>
        </div>
      ),
    },
    {
      key: "status", header: "Status",
      render: (r) => (
        <div>
          <Badge status={r.status} />
          {checked[r.order]?.error && <p className="mt-1 text-xs text-red-600">{checked[r.order].error}</p>}
          {checked[r.order] && !checked[r.order].error && <p className="mt-1 text-[11px] text-navy-500">checked {relTime(checked[r.order].at)}</p>}
        </div>
      ),
    },
    {
      key: "sell", header: "Charge", align: "right",
      render: (r) => (
        <div>
          <p className="font-semibold">{fmtGhs(r.sell)}</p>
          {r.refunded > 0 && <p className="text-xs text-emerald-700">+{fmtGhs(r.refunded)} refunded</p>}
        </div>
      ),
    },
    { key: "start_count", header: "Start count", align: "right", render: (r) => (r.status === "Pending" ? <span className="text-navy-500">—</span> : fmtInt(r.start_count)) },
    { key: "remains", header: "Remains", align: "right", render: (r) => fmtInt(r.remains) },
    {
      key: "progress", header: "Progress", className: "min-w-[140px]",
      render: (r) => (
        <div>
          <Progress value={r.progress} tone={r.status === "Completed" ? "green" : r.status === "Canceled" ? "red" : r.status === "Partial" ? "amber" : "brand"} />
          <p className="mt-1 text-[11px] text-navy-500">{fmtInt(r.total - r.remains)} / {fmtInt(r.total)}{r.runs > 1 ? ` · ${r.runs} runs` : ""}</p>
        </div>
      ),
    },
    {
      key: "_act", header: "", sortable: false, align: "right",
      render: (r) => {
        const s = svcMap[r.service];
        const canRefill = s?.refill && (r.status === "Completed" || r.status === "Partial");
        return canRefill ? (
          <Button size="sm" variant="outline" icon={RotateCcw} disabled={!!busy} onClick={() => refill([r.order])}>Refill</Button>
        ) : null;
      },
    },
  ];

  const selRows = rows.filter((r) => selected.has(r.order));
  const cancellable = selRows.filter((r) => ACTIVE(r.status)).length;

  return (
    <>
      <PageHeader title="My orders" subtitle="Track delivery, request refills and cancel orders that haven't finished."
        actions={<Button as={Link} to="/app/growth" icon={TrendingUp}>New order</Button>} />

      <Tabs className="mb-4" value={tab} onChange={(t) => { setTab(t); }}
        tabs={ORDER_TABS.map((t) => ({ id: t, label: t, count: counts[t] }))} />

      <DataTable
        loading={!ready}
        columns={columns}
        rows={shown}
        pageSize={10}
        searchKeys={["order", "name", "link", "status", "category"]}
        emptyIcon={ListOrdered}
        emptyTitle={rows.length ? `No ${tab.toLowerCase()} orders` : "No orders yet"}
        emptyMessage={rows.length ? "Try another status tab." : "Place your first growth order to see it here."}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            {selIds.length > 0 && <span className="text-xs font-medium text-navy-600">{selIds.length} selected{selIds.length > 100 ? " (max 100 per refresh)" : ""}</span>}
            <Button size="sm" variant="outline" icon={RefreshCw} loading={busy === "refresh"} disabled={!!busy || !shown.length} onClick={refresh}>
              {selIds.length ? "Refresh selected" : "Refresh status"}
            </Button>
            <Button size="sm" variant="outline" icon={RotateCcw} loading={busy === "refill"} disabled={!!busy || !selIds.length} onClick={() => refill(selIds)}>Refill</Button>
            <Button size="sm" variant="outline" icon={XCircle} loading={busy === "cancel"} disabled={!!busy || !selIds.length}
              className="text-red-700 hover:bg-red-50" onClick={() => setConfirmCancel(true)}>Cancel</Button>
          </div>
        }
      />

      <Confirm open={confirmCancel} onClose={() => setConfirmCancel(false)} onConfirm={cancel} danger confirmLabel="Cancel orders"
        title={`Cancel ${selIds.length} order${selIds.length === 1 ? "" : "s"}?`}
        message={`Only Pending or In-progress orders on services that support cancel can be canceled (${cancellable} of ${selIds.length} selected look eligible). Undelivered units are refunded to your cash wallet automatically.`} />

      <Modal open={!!results} onClose={() => setResults(null)} title={results?.title} size="md"
        subtitle={results ? `${results.items.filter((i) => i.ok).length} succeeded · ${results.items.filter((i) => !i.ok).length} failed` : undefined}
        footer={<Button onClick={() => setResults(null)}>Done</Button>}>
        <ul className="divide-y divide-[#f3ece3]">
          {results?.items.map((i) => (
            <li key={i.order} className="flex items-start gap-3 py-2.5 text-sm">
              {i.ok ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" /> : <AlertTriangle size={17} className="mt-0.5 shrink-0 text-red-600" />}
              <span className="font-semibold text-navy-900">#{i.order}</span>
              <span className={i.ok ? "text-navy-700" : "text-red-700"}>{i.msg}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

/* ───────────────────────────── Refills ───────────────────────────── */
export function Refills() {
  const toast = useToast();
  const refills = useHistory("refills");
  const orders = useHistory("smm");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [lastSync, setLastSync] = useState(null);

  useEffect(() => { const t = setTimeout(() => setReady(true), 500); return () => clearTimeout(t); }, []);
  const orderMap = useMemo(() => Object.fromEntries(orders.map((o) => [o.order, o])), [orders]);
  const rows = refills.map((r) => ({ ...r, id: r.refill, name: orderMap[r.order]?.name || "—", link: orderMap[r.order]?.link || "" }));

  async function refresh() {
    if (!rows.length) return;
    setBusy(true);
    const res = await smm.refillStatus(rows.slice(0, 100).map((r) => r.refill));
    setBusy(false);
    if (!Array.isArray(res)) { toast.error(res?.error || "Couldn't refresh refills"); return; }
    const e = {};
    res.forEach((r) => { if (r.status && typeof r.status === "object") e[r.refill] = r.status.error; });
    setErrors(e);
    setLastSync(Date.now());
    const n = Object.keys(e).length;
    n ? toast.error(`${n} refill(s) returned an error`) : toast.success(`Refill status refreshed (${res.length}).`);
  }

  const columns = [
    { key: "refill", header: "Refill", render: (r) => <span className="font-semibold text-navy-900">#{r.refill}</span> },
    {
      key: "order", header: "Order",
      render: (r) => (
        <div className="max-w-[280px]">
          <p className="font-medium text-navy-900">#{r.order} <span className="font-normal text-navy-600">· {r.name}</span></p>
          {r.link && <p className="truncate text-xs text-navy-500" title={r.link}>{r.link}</p>}
        </div>
      ),
    },
    {
      key: "status", header: "Status",
      render: (r) => (
        <div>
          <Badge status={r.status} />
          {errors[r.refill] && <p className="mt-1 text-xs text-red-600">{errors[r.refill]}</p>}
        </div>
      ),
    },
    { key: "created_at", header: "Requested", render: (r) => <span title={fmtDateTime(r.created_at)}>{relTime(r.created_at)}</span> },
  ];

  return (
    <>
      <PageHeader title="Refills" subtitle="Refill requests for orders that dropped after delivery."
        actions={<>
          {lastSync && <span className="text-xs text-navy-500">Synced {relTime(lastSync)}</span>}
          <Button variant="outline" icon={RefreshCw} loading={busy} disabled={!rows.length} onClick={refresh}>Refresh status</Button>
          <Button as={Link} to="/app/growth/orders" icon={ListOrdered}>My orders</Button>
        </>} />
      <DataTable
        loading={!ready}
        columns={columns}
        rows={rows}
        pageSize={10}
        searchKeys={["refill", "order", "name", "status"]}
        emptyIcon={Repeat}
        emptyTitle="No refills yet"
        emptyMessage="Request a refill from My orders on a completed order whose service offers refill."
      />
    </>
  );
}
