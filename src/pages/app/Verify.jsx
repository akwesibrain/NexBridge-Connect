// Verifications — one-time foreign SMS numbers + disposable email inboxes.
// All provider calls go through src/services/provider.js (mock today, backend later).
// Money: we DEBIT the customer's sell price before buying and CREDIT it back only if the
// buy call itself returns { error }. Later refunds (refunded / failed / cancelled) are
// credited automatically by WalletProvider via provider.onRefund — never here.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search, Copy, Check, Smartphone, MailCheck, Timer, RotateCcw, X, Sparkles, Inbox,
  Wallet, Loader2, ShieldCheck, Globe2, History as HistoryIcon, ArrowRight,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import { Card, CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import Progress from "../../components/ui/Progress";
import Skeleton from "../../components/ui/Skeleton";
import { Input, Toggle } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import ServiceLogo from "../../components/ServiceLogo";
import { cn } from "../../lib/cn";
import { fmtGhs, fmtInt, fmtDateTime, relTime } from "../../lib/format";
import { sms, email, sellPrice, useResellerSettings, useHistory, history } from "../../services/provider";
import { useWallet } from "../../lib/wallet.jsx";
import { EMAIL_SITE_SUGGESTIONS } from "../../data/resellerMock";

const POLL_MS = 5000;
const CANCEL_LOCK_MS = 2 * 60 * 1000;
const FINAL = new Set(["received", "refunded", "cancelled", "failed"]);

// ── small helpers ────────────────────────────────────────────────────────────
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const fmtWait = (s) => (s < 60 ? `~${s}s` : `~${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);
const initials = (name = "") =>
  name.split(/[\s/()]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const cleanSite = (v = "") =>
  v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];

function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function Avatar({ label, className }) {
  return (
    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 font-display text-sm font-bold text-brand-700", className)}>
      {initials(label)}
    </span>
  );
}

function CopyButton({ value, what = "Value" }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return undefined;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setDone(true);
      toast.success(`${what} copied`);
    } catch {
      toast.error("We couldn't copy that. Select it and copy it manually.");
    }
  };
  return (
    <Button variant="outline" size="sm" icon={done ? Check : Copy} onClick={copy} aria-label={`Copy ${what.toLowerCase()}`}>
      {done ? "Copied" : "Copy"}
    </Button>
  );
}

function CashChip() {
  const { cash } = useWallet();
  return (
    <Link to="/app/wallet"
      className="inline-flex h-10 items-center gap-2 rounded-[11px] border border-[#e0d8cf] bg-white px-3.5 text-sm text-navy-700 transition hover:bg-surface-muted">
      <Wallet size={16} className="text-brand-600" />
      Cash <span className="font-mono font-semibold text-navy-900">{fmtGhs(cash)}</span>
    </Link>
  );
}

// ── Active order card (shared by SMS + email) ────────────────────────────────
// order: { key, id, address, title, subtitle, sell, created_at (ms), expires_at, status, code, text, attempt, autoRetry }
const normalize = (kind, res) => ({
  status: res.status,
  code: res.code ?? null,
  text: res.text ?? (kind === "sms" ? res.sms : res.message) ?? null,
  address: (kind === "sms" ? res.number : res.email) ?? undefined,
  expires_at: res.expires_at,
});

function ActiveOrderCard({ kind, order, onDismiss }) {
  const api = kind === "sms" ? sms : email;
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [cur, setCur] = useState(order);
  const curRef = useRef(cur);
  curRef.current = cur;
  const [cancelling, setCancelling] = useState(false);

  const done = FINAL.has(cur.status);
  const now = useNow(!done);

  // Poll status every 5 s until a final state; follow retry_id on auto-retry.
  useEffect(() => {
    if (done) return undefined;
    let alive = true;
    const poll = async () => {
      const id = curRef.current.id;
      const res = await api.status(id);
      if (!alive || curRef.current.id !== id || res.error) return;
      const base = curRef.current;

      if (res.status === "refunded" && res.retry_id) {
        const nextId = res.retry_id;
        const next = await api.status(nextId);
        if (!alive) return;
        const n = next.error ? {} : normalize(kind, next);
        const stillRetrying = next.status === "refunded" && next.retry_id;
        setCur({
          ...base, ...n, id: nextId, code: n.code ?? null, text: n.text ?? null,
          address: n.address ?? base.address,
          status: next.error || stillRetrying ? "waiting" : next.status,
          attempt: (base.attempt || 1) + 1,
          // We only learn about the swap now, so the 2-min cancel lock restarts from here
          // (never earlier than the provider's own lock).
          created_at: Date.now(),
        });
        toastRef.current.info(`No code on that number, so we swapped it (try ${(base.attempt || 1) + 1} of 3). No extra charge.`);
        return;
      }

      const n = normalize(kind, res);
      setCur({ ...base, ...n, address: n.address ?? base.address });
      if (base.status !== res.status) {
        if (res.status === "received") toastRef.current.success(`Code received for ${base.title}`);
        else if (res.status === "refunded" || res.status === "failed")
          toastRef.current.info(`No code arrived. ${fmtGhs(base.sell)} is back in your cash wallet.`);
      }
    };
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => { alive = false; clearInterval(t); };
  }, [done, api, kind]);

  const sinceBuy = now - cur.created_at;
  const lockLeft = CANCEL_LOCK_MS - sinceBuy;
  const locked = lockLeft > 0;
  const expiresIn = new Date(cur.expires_at).getTime() - now;

  const cancel = async () => {
    setCancelling(true);
    const res = await api.cancel(cur.id);
    setCancelling(false);
    if (res.error) { toast.error(res.error); return; }
    setCur((c) => ({ ...c, status: "cancelled" }));
    toast.success(`Cancelled. ${fmtGhs(cur.sell)} is back in your cash wallet.`);
  };

  const label = kind === "sms" ? "Your number" : "Your inbox";

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-[#f3ece3] px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar label={cur.title} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-navy-900">{cur.title}</p>
            <p className="truncate text-xs text-navy-600">
              {cur.subtitle} &middot; <span className="font-mono">#{cur.id}</span>
              {cur.attempt > 1 && <> &middot; try {cur.attempt} of 3</>}
            </p>
          </div>
        </div>
        <Badge status={cur.status} />
      </div>

      <div className="flex-1 space-y-4 p-5" aria-live="polite">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-navy-500">{label}</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="break-all font-mono text-lg font-semibold text-navy-900 sm:text-xl">{cur.address}</p>
            <CopyButton value={cur.address} what={kind === "sms" ? "Number" : "Email address"} />
          </div>
        </div>

        {cur.status === "waiting" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted px-4 py-3">
            <span className="inline-flex items-center gap-2 text-sm text-navy-700">
              <Loader2 size={16} className="animate-spin text-brand-600" />
              Waiting for the code. We check every 5 seconds.
            </span>
            <span className={cn("inline-flex items-center gap-1.5 font-mono text-sm", expiresIn < 120000 ? "text-red-700" : "text-navy-700")}>
              <Timer size={15} /> {expiresIn > 0 ? `Expires in ${mmss(expiresIn)}` : "Expired, refund on the way"}
            </span>
          </div>
        )}

        {cur.status === "received" && (
          <div className="rounded-xl bg-emerald-50 p-4 ring-1 ring-inset ring-emerald-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">Your code</p>
                <p className="font-mono text-4xl font-bold tracking-[0.18em] text-navy-900">{cur.code}</p>
              </div>
              <CopyButton value={cur.code} what="Code" />
            </div>
            {cur.text && <p className="mt-3 border-t border-emerald-200 pt-3 text-sm text-navy-700">{cur.text}</p>}
          </div>
        )}

        {(cur.status === "refunded" || cur.status === "failed" || cur.status === "cancelled") && (
          <div className="flex items-start gap-2.5 rounded-xl bg-surface-muted px-4 py-3 text-sm text-navy-700">
            <RotateCcw size={16} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              {cur.status === "cancelled" ? "You cancelled this order." : "No code arrived in time."}{" "}
              <span className="font-medium text-navy-900">{fmtGhs(cur.sell)}</span> has been returned to your cash wallet.
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[#f3ece3] px-5 py-3 text-xs text-navy-600">
        <span>
          Paid <span className="font-mono font-semibold text-navy-800">{fmtGhs(cur.sell)}</span>
          {kind === "sms" && cur.autoRetry && !done && <> &middot; auto-retry on</>}
        </span>
        {done ? (
          <Button variant="ghost" size="sm" icon={X} onClick={onDismiss}>Dismiss</Button>
        ) : (
          <Button variant="outline" size="sm" loading={cancelling} disabled={locked}
            onClick={cancel} title={locked ? "Cancelling unlocks 2 minutes after purchase" : undefined}>
            {locked ? `Cancel in ${mmss(lockLeft)}` : "Cancel and refund"}
          </Button>
        )}
      </div>
    </Card>
  );
}

function ActiveOrders({ kind, orders, onDismiss, innerRef }) {
  if (!orders.length) return null;
  return (
    <section ref={innerRef} className="mb-6 scroll-mt-24">
      <h2 className="mb-3 font-display text-lg font-bold text-navy-900">
        Active {kind === "sms" ? "numbers" : "inboxes"} <span className="text-navy-500">({orders.length})</span>
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {orders.map((o) => (
          <ActiveOrderCard key={o.key} kind={kind} order={o} onDismiss={() => onDismiss(o.key)} />
        ))}
      </div>
    </section>
  );
}

function StepTitle({ n, children }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{n}</span>
      {children}
    </span>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// SMS numbers
// ═════════════════════════════════════════════════════════════════════════════
const smsToActive = (o) => ({
  key: o.id, id: o.id, address: o.number, title: o.service_name, subtitle: o.country_name, sell: o.sell,
  created_at: new Date(o.created_at).getTime(), expires_at: o.expires_at, status: o.status,
  code: o.code, text: o.sms, attempt: o.attempt || 1, autoRetry: false,
});

export function SmsNumbers() {
  useResellerSettings(); // re-render when admin changes markup
  const toast = useToast();
  const { cash, debit, credit } = useWallet();
  const hist = useHistory("sms");

  const [services, setServices] = useState(null);
  const [q, setQ] = useState("");
  const [svc, setSvc] = useState(null);
  const [countries, setCountries] = useState(null);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [autoRetry, setAutoRetry] = useState(true);
  const [buying, setBuying] = useState(null);
  const [active, setActive] = useState(() => history.sms().filter((o) => o.status === "waiting").map(smsToActive));
  const activeRef = useRef(null);
  const stepTwoRef = useRef(null);
  const reqRef = useRef(0);

  useEffect(() => {
    let alive = true;
    sms.services().then((res) => { if (alive) setServices(Array.isArray(res) ? res : []); });
    return () => { alive = false; };
  }, []);

  const loadCountries = async (service, quiet = false) => {
    const req = ++reqRef.current;
    if (!quiet) { setCountriesLoading(true); setCountries(null); }
    const res = await sms.countries(service.service);
    if (req !== reqRef.current) return; // a newer selection won
    setCountriesLoading(false);
    if (res.error) { toast.error(res.error); setCountries([]); return; }
    setCountries(res);
  };

  const pickService = (s) => {
    setSvc(s);
    loadCountries(s);
    setTimeout(() => stepTwoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const shownServices = useMemo(() => {
    if (!services) return null;
    const s = q.trim().toLowerCase();
    return s ? services.filter((x) => x.name.toLowerCase().includes(s) || x.service.includes(s)) : services;
  }, [services, q]);

  const rows = (countries || []).map((r) => {
    const stockNum = r.stock ?? r.count;
    const inStock = r.in_stock !== undefined ? Boolean(r.in_stock) : Number(stockNum || 0) > 0;
    return { ...r, id: r.country, sell: sellPrice(r.price, "sms"), stockNum, inStock };
  });

  const buy = async (row) => {
    const price = row.sell;
    if (price > cash) { toast.error(`This number costs ${fmtGhs(price)} and you have ${fmtGhs(cash)}. Top up your cash wallet first.`); return; }
    if (!debit(price, `SMS number · ${svc.name} · ${row.name}`)) { toast.error("Not enough cash in your wallet."); return; }
    setBuying(row.country);
    const res = await sms.buy({ service: svc.service, country: row.country, auto_retry: autoRetry ? 1 : 0 });
    setBuying(null);
    if (res.error) {
      credit(price, `Reversal · SMS number not issued (${svc.name})`);
      toast.error(`${res.error}. You have not been charged.`);
      return;
    }
    setActive((a) => [{
      key: res.id, id: res.id, address: res.number, title: svc.name, subtitle: row.name, sell: price,
      created_at: Date.now(), expires_at: res.expires_at, status: res.status, code: null, text: null,
      attempt: 1, autoRetry,
    }, ...a]);
    toast.success(`Number ready: ${res.number}. Use it on ${svc.name} now.`);
    loadCountries(svc, true); // stock changed
    setTimeout(() => activeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const countryCols = [
    { key: "name", header: "Country", render: (r) => (
      <span className="flex items-center gap-2.5">
        <span className="grid h-7 w-9 place-items-center rounded-md bg-surface-sunken font-mono text-[11px] font-semibold uppercase text-navy-700">{r.country}</span>
        <span className="font-medium text-navy-900">{r.name}</span>
        {r.best && <Badge tone="blue"><Sparkles size={11} /> Best</Badge>}
      </span>
    ) },
    { key: "sell", header: "Price", align: "right", render: (r) => <span className="font-mono font-semibold text-navy-900">{fmtGhs(r.sell)}</span> },
    { key: "inStock", header: "In stock", align: "right", render: (r) => r.inStock
      ? (r.stockNum != null ? <span className="font-mono">{fmtInt(r.stockNum)}</span> : <Badge tone="green">In stock</Badge>)
      : <span className="text-xs font-medium text-red-700">Sold out</span> },
    { key: "success_rate", header: "Success", render: (r) => r.success_rate != null ? (
      <span className="flex min-w-[110px] items-center gap-2">
        <Progress value={Number(r.success_rate)} tone={Number(r.success_rate) >= 85 ? "green" : Number(r.success_rate) >= 72 ? "amber" : "red"} className="h-1.5 w-16" />
        <span className="font-mono text-xs">{r.success_rate}%</span>
      </span>
    ) : <span className="text-xs text-navy-400">—</span> },
    { key: "avg_seconds", header: "Avg wait", align: "right", render: (r) => <span className="font-mono text-xs">{r.avg_seconds != null ? fmtWait(Number(r.avg_seconds)) : "—"}</span> },
    { key: "score", header: "Score", align: "right", render: (r) => <span className="font-mono text-xs text-navy-700">{r.score != null ? Number(r.score).toFixed(0) : "—"}</span> },
    { key: "action", header: "", sortable: false, align: "right", render: (r) => (
      <Button size="sm" disabled={!r.inStock || (buying && buying !== r.country)} loading={buying === r.country} onClick={() => buy(r)}>
        Buy
      </Button>
    ) },
  ];

  const histRows = hist.map((o) => ({ ...o, created_ms: new Date(o.created_at).getTime() }));
  const histCols = [
    { key: "id", header: "Order", render: (o) => <span className="font-mono text-xs">#{o.id}</span> },
    { key: "service_name", header: "Service" },
    { key: "country_name", header: "Country" },
    { key: "number", header: "Number", render: (o) => <span className="font-mono text-xs">{o.number}</span> },
    { key: "code", header: "Code", render: (o) => o.code ? <span className="font-mono font-semibold text-navy-900">{o.code}</span> : <span className="text-navy-500">—</span> },
    { key: "sell", header: "Paid", align: "right", render: (o) => <span className="font-mono">{fmtGhs(o.sell)}</span> },
    { key: "status", header: "Status", render: (o) => (
      o.retry_id
        // Upstream marks a swapped number "refunded", but the charge carried over to the retry.
        ? <Badge tone="amber"><RotateCcw size={11} /> Retried → #{o.retry_id}</Badge>
        : <Badge status={o.status} />
    ) },
    { key: "created_ms", header: "Bought", render: (o) => <span title={fmtDateTime(o.created_at)} className="text-xs text-navy-600">{relTime(o.created_at)}</span> },
  ];

  return (
    <>
      <PageHeader title="SMS numbers"
        subtitle="Rent a one-time foreign number, receive a verification code, and only pay when it can work."
        actions={<CashChip />} />

      <ActiveOrders kind="sms" orders={active} innerRef={activeRef}
        onDismiss={(key) => setActive((a) => a.filter((o) => o.key !== key))} />

      <Card className="mb-6">
        <CardHeader title={<StepTitle n={1}>Which app is asking for the code?</StepTitle>}
          action={
            <div className="relative w-full max-w-[16rem]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-500" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services" aria-label="Search services" className="pl-9" />
            </div>
          } />
        <div className="p-5">
          {!shownServices ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-[#efe7dd] p-3">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                </div>
              ))}
            </div>
          ) : shownServices.length === 0 ? (
            <EmptyState icon={Search} title="No service matches that search"
              message={<>Try a shorter name, or pick <button className="font-medium text-brand-700 underline" onClick={() => setQ("other")}>Any other service</button>.</>} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {shownServices.map((s) => {
                const on = svc?.service === s.service;
                return (
                  <button key={s.service} onClick={() => pickService(s)} aria-pressed={on}
                    className={cn("flex items-center gap-3 rounded-xl border p-3 text-left transition",
                      on ? "border-brand-600 bg-brand-50/60 ring-1 ring-brand-600" : "border-[#efe7dd] hover:border-[#e0d3c5] hover:bg-surface-muted")}>
                    <ServiceLogo service={s.service} name={s.name} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-navy-900">{s.name}</span>
                      <span className="block text-xs text-navy-600">
                        {s.price_from != null ? (
                          <>from <span className="font-mono text-navy-800">{fmtGhs(sellPrice(s.price_from, "sms"))}</span>{s.count != null ? ` · ${fmtInt(s.count)}` : ""}</>
                        ) : (
                          <span className="font-mono text-[11px] text-navy-500">Code: {s.service} · View rates</span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <section ref={stepTwoRef} className="mb-8 scroll-mt-24">
        {!svc ? (
          <EmptyState icon={Globe2} title="Pick a service to see countries"
            message="We'll list every country with numbers in stock, ranked by how reliably codes arrive." />
        ) : (
          <>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-display text-lg font-bold text-navy-900">
                <StepTitle n={2}>Pick a country for {svc.name}</StepTitle>
              </h2>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#efe7dd] bg-white px-3.5 py-2">
                <Toggle checked={autoRetry} onChange={setAutoRetry} label="Auto-retry" />
                <span className="text-sm">
                  <span className="font-medium text-navy-900">Auto-retry</span>
                  <span className="block text-xs text-navy-600">If no code arrives we swap the number: max 3 tries, never above 1.5× price.</span>
                </span>
              </label>
            </div>
            <DataTable columns={countryCols} rows={rows} loading={countriesLoading || !countries} pageSize={15} dense
              searchKeys={["name", "country"]} emptyIcon={Globe2} emptyTitle="No countries for this service right now" />
            <p className="mt-2 flex items-center gap-1.5 text-xs text-navy-500">
              <ShieldCheck size={13} /> Ranked by score (success rate and speed). If no code arrives, you get a full refund to your cash wallet.
            </p>
          </>
        )}
      </section>

      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-navy-900"><HistoryIcon size={18} className="text-navy-500" /> History</h2>
      <DataTable columns={histCols} rows={histRows} searchKeys={["id", "service_name", "country_name", "number", "code", "status"]}
        emptyIcon={Smartphone} emptyTitle="No numbers yet" emptyMessage="Numbers you buy will show up here with their codes." />
    </>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Email codes
// ═════════════════════════════════════════════════════════════════════════════
const SITE_SUGGESTIONS = [...new Set(["discord.com", "instagram.com", "x.com", "tiktok.com", ...EMAIL_SITE_SUGGESTIONS])];

const emailToActive = (o) => ({
  key: o.id, id: o.id, address: o.email, title: o.site, subtitle: o.domain, sell: o.sell,
  created_at: new Date(o.created_at).getTime(), expires_at: o.expires_at, status: o.status,
  code: o.code, text: o.message, attempt: 1,
});

export function EmailCodes() {
  useResellerSettings();
  const toast = useToast();
  const { cash, debit, credit } = useWallet();
  const hist = useHistory("email");

  const [site, setSite] = useState("");
  const [searched, setSearched] = useState(null); // site the domains belong to
  const [domains, setDomains] = useState(null);
  const [loading, setLoading] = useState(false);
  const [buying, setBuying] = useState(null);
  const [active, setActive] = useState(() => history.email().filter((o) => o.status === "waiting").map(emailToActive));
  const activeRef = useRef(null);
  const reqRef = useRef(0);

  const find = async (value = site) => {
    const s = cleanSite(value);
    if (!s || !s.includes(".")) { toast.error("Enter the website that will send the code, like discord.com"); return; }
    setSite(s);
    const req = ++reqRef.current;
    setLoading(true); setSearched(s); setDomains(null);
    const res = await email.domains(s);
    if (req !== reqRef.current) return;
    setLoading(false);
    if (res.error) { toast.error(res.error); setDomains([]); return; }
    setDomains(res);
  };

  const rows = (domains || [])
    .map((d) => {
      const stockNum = d.stock ?? d.count;
      const inStock = d.in_stock !== undefined ? Boolean(d.in_stock) : Number(stockNum || 0) > 0;
      return { ...d, id: d.domain, sell: sellPrice(d.price, "email"), stockNum, inStock };
    })
    .sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.sell - b.sell);

  const buy = async (row) => {
    const price = row.sell;
    const forSite = searched;
    if (price > cash) { toast.error(`This inbox costs ${fmtGhs(price)} and you have ${fmtGhs(cash)}. Top up your cash wallet first.`); return; }
    if (!debit(price, `Email inbox · ${forSite} · ${row.domain}`)) { toast.error("Not enough cash in your wallet."); return; }
    setBuying(row.domain);
    const res = await email.buy({ site: forSite, domain: row.domain });
    setBuying(null);
    if (res.error) {
      credit(price, `Reversal · email inbox not issued (${forSite})`);
      toast.error(`${res.error}. You have not been charged.`);
      return;
    }
    setActive((a) => [{
      key: res.id, id: res.id, address: res.email, title: res.site, subtitle: row.domain, sell: price,
      created_at: Date.now(), expires_at: res.expires_at, status: res.status, code: null, text: null, attempt: 1,
    }, ...a]);
    toast.success(`Inbox ready: ${res.email}`);
    setTimeout(() => activeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const domainCols = [
    { key: "domain", header: "Domain", render: (d) => (
      <span className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-surface-sunken text-navy-600"><Inbox size={15} /></span>
        <span className="font-mono text-sm font-medium text-navy-900">@{d.domain}</span>
      </span>
    ) },
    { key: "sell", header: "Price", align: "right", render: (d) => <span className="font-mono font-semibold text-navy-900">{fmtGhs(d.sell)}</span> },
    { key: "inStock", header: "In stock", align: "right", render: (d) => d.inStock
      ? (d.stockNum != null ? <span className="font-mono">{fmtInt(d.stockNum)}</span> : <Badge tone="green">In stock</Badge>)
      : <span className="text-xs font-medium text-red-700">Sold out</span> },
    { key: "action", header: "", sortable: false, align: "right", render: (d) => (
      <Button size="sm" disabled={!d.inStock || (buying && buying !== d.domain)} loading={buying === d.domain} onClick={() => buy(d)}>Buy</Button>
    ) },
  ];

  const histRows = hist.map((o) => ({ ...o, created_ms: new Date(o.created_at).getTime() }));
  const histCols = [
    { key: "id", header: "Order", render: (o) => <span className="font-mono text-xs">#{o.id}</span> },
    { key: "site", header: "Site" },
    { key: "email", header: "Inbox", render: (o) => <span className="font-mono text-xs">{o.email}</span> },
    { key: "code", header: "Code", render: (o) => o.code ? <span className="font-mono font-semibold text-navy-900">{o.code}</span> : <span className="text-navy-500">—</span> },
    { key: "sell", header: "Paid", align: "right", render: (o) => <span className="font-mono">{fmtGhs(o.sell)}</span> },
    { key: "status", header: "Status", render: (o) => <Badge status={o.status} /> },
    { key: "created_ms", header: "Bought", render: (o) => <span title={fmtDateTime(o.created_at)} className="text-xs text-navy-600">{relTime(o.created_at)}</span> },
  ];

  return (
    <>
      <PageHeader title="Email codes"
        subtitle="Get a fresh inbox for one sign-up and read the verification code right here."
        actions={<CashChip />} />

      <ActiveOrders kind="email" orders={active} innerRef={activeRef}
        onDismiss={(key) => setActive((a) => a.filter((o) => o.key !== key))} />

      <Card className="mb-6">
        <CardHeader title={<StepTitle n={1}>Which website will send the code?</StepTitle>}
          subtitle="Inbox stock and price depend on the site." />
        <div className="p-5">
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); find(); }}>
            <div className="relative flex-1">
              <Globe2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-500" />
              <Input value={site} onChange={(e) => setSite(e.target.value)} placeholder="discord.com" list="nxb-email-sites"
                aria-label="Website" className="pl-9 font-mono" autoComplete="off" />
              <datalist id="nxb-email-sites">{SITE_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
            </div>
            <Button type="submit" icon={ArrowRight} loading={loading}>Find inboxes</Button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {SITE_SUGGESTIONS.slice(0, 8).map((s) => (
              <button key={s} type="button" onClick={() => find(s)}
                className={cn("rounded-full px-3 py-1 font-mono text-xs ring-1 ring-inset transition",
                  searched === s ? "bg-brand-50 text-brand-700 ring-brand-200" : "bg-white text-navy-700 ring-[#e7dfd6] hover:bg-surface-muted")}>
                {s}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <section className="mb-8">
        {!searched ? (
          <EmptyState icon={MailCheck} title="Enter a website to see inboxes"
            message="We'll show the email domains that site accepts, with stock and price." />
        ) : (
          <>
            <h2 className="mb-3 font-display text-lg font-bold text-navy-900">
              <StepTitle n={2}>Pick a domain for <span className="font-mono">{searched}</span></StepTitle>
            </h2>
            <DataTable columns={domainCols} rows={rows} loading={loading || !domains} searchable={false} pageSize={10} dense
              emptyIcon={Inbox} emptyTitle="No inboxes for this site right now" emptyMessage="Try again in a few minutes, or check the spelling." />
            <p className="mt-2 flex items-center gap-1.5 text-xs text-navy-500">
              <ShieldCheck size={13} /> If no code arrives before the inbox expires, you get a full refund to your cash wallet.
            </p>
          </>
        )}
      </section>

      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-navy-900"><HistoryIcon size={18} className="text-navy-500" /> History</h2>
      <DataTable columns={histCols} rows={histRows} searchKeys={["id", "site", "email", "code", "status"]}
        emptyIcon={MailCheck} emptyTitle="No inboxes yet" emptyMessage="Inboxes you buy will show up here with their codes." />
    </>
  );
}
