import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Wallet as WalletIcon, CreditCard, Receipt, Tag, TrendingUp, TrendingDown, Check,
  Download, ArrowRight, ShieldCheck, Loader2, CheckCircle2, Info, Banknote, Plus,
  ArrowDownLeft, ArrowUpRight, RotateCcw,
} from "lucide-react";
import Tabs from "../../components/ui/Tabs";
import { useWallet, getLastWalletError } from "../../lib/wallet.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Progress from "../../components/ui/Progress";
import DataTable from "../../components/ui/DataTable";
import Modal from "../../components/ui/Modal";
import { Field, Input, Select } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { AreaTrend } from "../../components/charts/Charts";
import { fmtInt, fmtGhs, fmtDate, fmtDateTime } from "../../lib/format";
import Skeleton from "../../components/ui/Skeleton";
import { useMockLoad } from "../../lib/useMockLoad";
import { ORG, PACKAGES, TRANSACTIONS, VOLUME_MONTHLY, COLORS } from "../../data/mock";

/* ── GHS cash wallet helpers ─────────────────────────────────────────────── */
const CASH_PRESETS = [50, 100, 250, 500];
const CASH_MIN = 10;
const CASH_MAX = 20000;

/** Classify a wallet ledger entry for display. */
function ledgerKind(e) {
  const m = String(e.memo || "").toLowerCase();
  if (e.type === "credit" && /(refund|reversal|cancel)/.test(m)) return "refund";
  if (e.type === "credit") return "top-up";
  return "service";
}
const KIND_META = {
  "top-up": { label: "Top-up", tone: "green", icon: ArrowDownLeft },
  refund: { label: "Refund", tone: "navy", icon: RotateCcw },
  service: { label: "Service debit", tone: "amber", icon: ArrowUpRight },
};

/** "Top up cash" checkout (presets + custom amount, MoMo / card). Calls wallet.credit(). */
function TopUpCashModal({ open, onClose }) {
  const toast = useToast();
  const { cash, credit } = useWallet();
  const [preset, setPreset] = useState(100);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState("momo");
  const [phone, setPhone] = useState("");
  const [phase, setPhase] = useState("form"); // form | processing | success
  const [paid, setPaid] = useState(0);
  const [error, setError] = useState(null);

  const amount = custom !== "" ? Math.round(Number(custom) * 100) / 100 : preset;
  const invalid = !(amount >= CASH_MIN && amount <= CASH_MAX);
  const reset = () => { setPhase("form"); setCustom(""); setPreset(100); setPhone(""); setError(null); };
  const close = () => { if (phase === "processing") return; onClose(); setTimeout(reset, 200); };

  const pay = async () => {
    setError(null);
    if (invalid) return toast.error(`Enter an amount between ${fmtGhs(CASH_MIN)} and ${fmtGhs(CASH_MAX)}`);
    if (method === "momo" && phone.replace(/\D/g, "").length < 9) return toast.error("Enter your Mobile Money number");
    const memo = `Cash top-up · ${method === "momo" ? "Mobile Money" : "Card"}`;
    setPhase("processing");

    if (isSupabaseConfigured) {
      try {
        const ok = await credit(amount, memo);
        if (!ok) {
          const msg = getLastWalletError() || "Unable to complete top-up. Please try again.";
          setError(msg);
          setPhase("form");
          toast.error(msg);
          return;
        }
        setPaid(amount);
        setPhase("success");
      } catch (err) {
        const msg = err?.message || "Unable to complete top-up. Please try again.";
        setError(msg);
        setPhase("form");
        toast.error(msg);
      }
      return;
    }

    setTimeout(async () => {
      await credit(amount, memo);
      setPaid(amount);
      setPhase("success");
    }, 1800);
  };

  return (
    <Modal open={open} onClose={close}
      title={phase === "success" ? "Top-up successful" : phase === "processing" ? "Processing payment" : "Top up cash balance"}
      subtitle={phase === "form" ? "Cash pays for growth orders, SMS numbers and email codes." : undefined}
      footer={phase === "form" ? <><Button variant="outline" onClick={close}>Cancel</Button><Button icon={ShieldCheck} onClick={pay} disabled={invalid}>Pay {fmtGhs(invalid ? 0 : amount)}</Button></> : null}>
      {phase === "form" && (
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}
          <Field label="Amount">
            <div className="grid grid-cols-4 gap-2">
              {CASH_PRESETS.map((p) => {
                const on = custom === "" && preset === p;
                return (
                  <button key={p} type="button" onClick={() => { setPreset(p); setCustom(""); }}
                    className={`rounded-xl border px-2 py-3 text-sm font-bold transition ${on ? "border-brand-500 bg-brand-50/60 text-brand-700 ring-1 ring-brand-500" : "border-[#efe7dd] text-navy-800 hover:border-brand-300"}`}>
                    {fmtGhs(p)}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Or enter a custom amount (GHS)" hint={`Between ${fmtGhs(CASH_MIN)} and ${fmtGhs(CASH_MAX)}.`}>
            <Input type="number" min={CASH_MIN} max={CASH_MAX} step="0.01" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. 75" />
          </Field>
          <Field label="Payment method">
            <div className="grid gap-2 sm:grid-cols-2">
              {[["momo", "Mobile Money"], ["card", "Debit / Credit card"]].map(([v, l]) => (
                <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${method === v ? "border-brand-400 bg-brand-50/50" : "border-[#efe7dd]"}`}>
                  <input type="radio" name="cash-pm" checked={method === v} onChange={() => setMethod(v)} className="text-brand-600" />
                  <span className="font-medium text-navy-900">{l}</span>
                </label>
              ))}
            </div>
          </Field>
          {method === "momo"
            ? <Field label="Mobile number"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+233 20 123 4567" /></Field>
            : <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Card number" className="sm:col-span-3"><Input placeholder="4242 4242 4242 4242" /></Field>
                <Field label="Expiry"><Input placeholder="MM/YY" /></Field>
                <Field label="CVC"><Input placeholder="123" /></Field>
              </div>}
          <div className="rounded-xl bg-surface-muted p-4 text-sm">
            <div className="flex justify-between"><span className="text-navy-600">Current balance</span><span className="font-semibold text-navy-900">{fmtGhs(cash)}</span></div>
            <div className="mt-3 flex justify-between border-t border-[#efe7dd] pt-3"><span className="font-medium text-navy-800">Balance after top-up</span><span className="text-lg font-extrabold text-navy-900">{fmtGhs(invalid ? cash : cash + amount)}</span></div>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-navy-500">
            <Info size={13} /> {isSupabaseConfigured ? "Funds are credited directly to your GHS cash wallet." : "Simulated checkout. No real payment is taken."}
          </p>
        </div>
      )}
      {phase === "processing" && (
        <div className="flex flex-col items-center py-8 text-center">
          <Loader2 size={40} className="animate-spin text-brand-600" />
          <p className="mt-4 text-sm font-medium text-navy-900">Confirming your payment…</p>
          <p className="mt-1 text-xs text-navy-500">Updating your cash wallet balance…</p>
        </div>
      )}
      {phase === "success" && (
        <div className="flex flex-col items-center py-6 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={32} /></span>
          <p className="mt-4 text-base font-semibold text-navy-900">{fmtGhs(paid)} added to your cash balance</p>
          <p className="mt-1 text-sm text-navy-600">Your new balance is {fmtGhs(cash)}.</p>
          <Button className="mt-5 w-full" onClick={() => { close(); toast.success("Cash balance topped up"); }}>Done</Button>
        </div>
      )}
    </Modal>
  );
}

function CashBalanceCard({ loading, onTopUp }) {
  const { cash, ledger, loading: walletLoading } = useWallet();
  const isBusy = isSupabaseConfigured ? walletLoading : loading;
  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-br from-navy-800 to-brand-700 p-6 text-white">
        <div className="flex items-center justify-between"><span className="text-sm text-brand-100">Cash balance</span><Banknote size={20} className="text-brand-200" /></div>
        {isBusy
          ? <Skeleton className="mt-3 h-10 w-40" style={{ background: "rgba(255,255,255,.28)" }} />
          : <p className="mt-3 text-4xl font-extrabold">{fmtGhs(cash)}</p>}
        <p className="mt-1 text-sm text-brand-100">GHS &middot; growth orders, SMS numbers &amp; email codes</p>
        <Button variant="outline" className="mt-5 w-full" icon={Plus} onClick={onTopUp}>Top up cash</Button>
      </div>
      <CardBody>
        {isBusy ? (
          <div className="space-y-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-32" /></div>
        ) : ledger.length === 0 ? (
          <p className="text-sm text-navy-500">No cash activity yet.</p>
        ) : (
          <div className="space-y-2">
            {ledger.slice(0, 3).map((e) => {
              const k = KIND_META[ledgerKind(e)];
              return (
                <div key={e.id} className="flex items-center gap-2 text-sm">
                  <k.icon size={14} className={e.type === "credit" ? "text-emerald-600" : "text-navy-500"} />
                  <span className="flex-1 truncate text-navy-700">{e.memo}</span>
                  <span className={`font-semibold ${e.type === "credit" ? "text-emerald-700" : "text-navy-900"}`}>{e.type === "credit" ? "+" : "−"}{fmtGhs(e.amount)}</span>
                </div>
              );
            })}
            <Link to="/app/transactions?tab=cash" className="inline-block pt-1 text-xs font-medium text-brand-700">View cash ledger</Link>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export function Wallet() {
  const loading = useMockLoad();
  const [topUp, setTopUp] = useState(false);
  return (
    <>
      <PageHeader title="Wallet" subtitle="Your SMS credits, cash balance and usage."
        actions={<><Button variant="outline" icon={Plus} onClick={() => setTopUp(true)}>Top up cash</Button><Button as={Link} to="/app/buy-credits" icon={CreditCard}>Buy credits</Button></>} />
      <TopUpCashModal open={topUp} onClose={() => setTopUp(false)} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-1">
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-brand-700 to-navy-800 p-6 text-white">
            <div className="flex items-center justify-between"><span className="text-sm text-brand-100">Available balance</span><WalletIcon size={20} className="text-brand-200" /></div>
            {loading
              ? <Skeleton className="mt-3 h-10 w-40" style={{ background: "rgba(255,255,255,.28)" }} />
              : <p className="mt-3 text-4xl font-extrabold">{fmtInt(ORG.credits)}</p>}
            <p className="mt-1 text-sm text-brand-100">SMS credits &middot; {ORG.plan} plan</p>
            <Button as={Link} to="/app/buy-credits" variant="outline" className="mt-5 w-full" icon={ArrowRight}>Top up</Button>
          </div>
          <CardBody>
            {loading ? (
              <div className="space-y-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-2 w-full rounded-full" /><Skeleton className="h-3 w-32" /></div>
            ) : (<>
              <div className="mb-1 flex justify-between text-sm"><span className="text-navy-600">Monthly usage</span><span className="font-semibold text-navy-900">182,400 / 250,000</span></div>
              <Progress value={73} tone="brand" />
              <p className="mt-2 text-xs text-navy-500">Resets on 1 Dec 2026</p>
            </>)}
          </CardBody>
        </Card>
        <CashBalanceCard loading={loading} onTopUp={() => setTopUp(true)} />
        </div>
        <div className="grid h-fit gap-5 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-3">
            {loading ? Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="p-5">
                <div className="flex items-start justify-between"><Skeleton className="h-3 w-24" /><Skeleton className="h-9 w-9 rounded-lg" /></div>
                <Skeleton className="mt-3 h-7 w-28" />
              </Card>
            )) : (<>
              <StatCard label="Spent this month" value={fmtGhs(4260)} icon={TrendingDown} tone="red" />
              <StatCard label="Credits used" value="182,400" icon={TrendingUp} tone="brand" />
              <StatCard label="Avg. cost / SMS" value={fmtGhs(0.023)} icon={Tag} tone="navy" />
            </>)}
          </div>
          <Card>
            <CardHeader title="Credit usage" subtitle="Last 6 months" />
            <CardBody>{loading ? <Skeleton className="h-[200px] w-full rounded-xl" /> : <AreaTrend height={200} data={VOLUME_MONTHLY} series={[{ key: "sent", name: "Credits used", color: COLORS.brand }]} />}</CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

export function BuyCredits() {
  const toast = useToast();
  const [selected, setSelected] = useState(PACKAGES[1].name);
  const [method, setMethod] = useState("momo");
  const [phase, setPhase] = useState("idle"); // idle | processing | success
  const [open, setOpen] = useState(false);
  const pkg = PACKAGES.find((p) => p.name === selected);

  const pay = () => {
    setOpen(true); setPhase("processing");
    setTimeout(() => setPhase("success"), 1800);
  };

  return (
    <>
      <PageHeader title="Buy Credits" subtitle="Top up your SMS wallet." />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            {PACKAGES.map((p) => (
              <button key={p.name} onClick={() => setSelected(p.name)}
                className={`relative rounded-2xl border bg-white p-5 text-left transition ${selected === p.name ? "border-brand-500 ring-1 ring-brand-500" : "border-[#efe7dd] hover:border-brand-300"}`}>
                {p.popular && <span className="absolute -top-2.5 right-4 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">POPULAR</span>}
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-navy-900">{p.name}</h3>
                  <span className={`grid h-5 w-5 place-items-center rounded-full border ${selected === p.name ? "border-brand-600 bg-brand-600" : "border-[#e0d8cf]"}`}>{selected === p.name && <Check size={13} className="text-white" />}</span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-navy-900">{fmtGhs(p.price)}</p>
                <p className="text-sm text-navy-600">{fmtInt(p.units)} credits &middot; {fmtGhs(p.perSms)}/SMS</p>
              </button>
            ))}
          </div>
        </div>
        <Card className="h-fit">
          <CardHeader title="Checkout" />
          <CardBody className="space-y-4">
            <div className="rounded-xl bg-surface-muted p-4">
              <div className="flex justify-between text-sm"><span className="text-navy-600">Package</span><span className="font-semibold text-navy-900">{pkg.name}</span></div>
              <div className="mt-1 flex justify-between text-sm"><span className="text-navy-600">Credits</span><span className="font-semibold text-navy-900">{fmtInt(pkg.units)}</span></div>
              <div className="mt-3 flex justify-between border-t border-[#efe7dd] pt-3"><span className="font-medium text-navy-800">Total</span><span className="text-lg font-extrabold text-navy-900">{fmtGhs(pkg.price)}</span></div>
            </div>
            <Field label="Payment method">
              <div className="space-y-2">
                {[["momo", "Mobile Money"], ["card", "Debit / Credit card"], ["bank", "Bank transfer"]].map(([v, l]) => (
                  <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${method === v ? "border-brand-400 bg-brand-50/50" : "border-[#efe7dd]"}`}>
                    <input type="radio" name="pm" checked={method === v} onChange={() => setMethod(v)} className="text-brand-600" />
                    <span className="font-medium text-navy-900">{l}</span>
                  </label>
                ))}
              </div>
            </Field>
            {method === "momo" && <Field label="Mobile number"><Input placeholder="+233 20 123 4567" /></Field>}
            <Button className="w-full" icon={ShieldCheck} onClick={pay}>Pay {fmtGhs(pkg.price)}</Button>
            <p className="flex items-center gap-1.5 text-center text-xs text-navy-500"><Info size={13} /> Secured checkout.</p>
          </CardBody>
        </Card>
      </div>

      <Modal open={open} onClose={() => phase !== "processing" && setOpen(false)} title={phase === "success" ? "Payment successful" : "Processing payment"}>
        {phase === "processing" ? (
          <div className="flex flex-col items-center py-8 text-center">
            <Loader2 size={40} className="animate-spin text-brand-600" />
            <p className="mt-4 text-sm font-medium text-navy-900">Confirming your payment…</p>
            <p className="mt-1 text-xs text-navy-500">Please wait while we confirm your payment.</p>
          </div>
        ) : (
          <div className="flex flex-col items-center py-6 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={32} /></span>
            <p className="mt-4 text-base font-semibold text-navy-900">{fmtInt(pkg.units)} credits added</p>
            <p className="mt-1 text-sm text-navy-600">Your new balance is {fmtInt(ORG.credits + pkg.units)} credits.</p>
            <Button className="mt-5 w-full" onClick={() => { setOpen(false); toast.success("Credits added to wallet"); }}>Done</Button>
          </div>
        )}
      </Modal>
    </>
  );
}

export function Transactions() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "cash" ? "cash" : "credits";
  const setTab = (t) => setParams(t === "cash" ? { tab: "cash" } : {}, { replace: true });
  const { cash, ledger } = useWallet();
  const [topUp, setTopUp] = useState(false);
  const columns = [
    { key: "id", header: "Reference", render: (r) => <span className="font-mono text-xs font-medium text-navy-900">{r.id}</span> },
    { key: "package", header: "Package", render: (r) => <Badge tone="navy">{r.package}</Badge> },
    { key: "units", header: "Credits", align: "right", render: (r) => fmtInt(r.units) },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className="font-semibold">{fmtGhs(r.amount)}</span> },
    { key: "method", header: "Method" },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "date", header: "Date", render: (r) => fmtDate(r.date) },
  ];
  const paid = TRANSACTIONS.filter((t) => t.status === "paid");
  const rows = ledger.map((e) => ({ ...e, kind: KIND_META[ledgerKind(e)].label }));
  const sum = (k) => ledger.filter((e) => ledgerKind(e) === k).reduce((a, e) => a + e.amount, 0);
  const cashColumns = [
    { key: "date", header: "Date", render: (r) => <span className="whitespace-nowrap text-navy-700">{fmtDateTime(r.date)}</span> },
    { key: "memo", header: "Description", render: (r) => <span className="font-medium text-navy-900">{r.memo}</span> },
    { key: "kind", header: "Type", render: (r) => <Badge tone={KIND_META[ledgerKind(r)].tone}>{r.kind}</Badge> },
    { key: "amount", header: "Amount", align: "right", render: (r) => <span className={`font-semibold ${r.type === "credit" ? "text-emerald-700" : "text-navy-900"}`}>{r.type === "credit" ? "+" : "−"}{fmtGhs(r.amount)}</span> },
    { key: "balance", header: "Balance", align: "right", render: (r) => fmtGhs(r.balance) },
  ];
  return (
    <>
      <PageHeader title="Transaction History" subtitle="Your credit purchases, cash top-ups, service charges and refunds."
        actions={<>
          {tab === "cash" && <Button variant="outline" icon={Plus} onClick={() => setTopUp(true)}>Top up cash</Button>}
          <Button variant="outline" icon={Download} onClick={() => toast.success("Transactions exported")}>Export</Button>
        </>} />
      <TopUpCashModal open={topUp} onClose={() => setTopUp(false)} />
      <Tabs className="mb-5" value={tab} onChange={setTab}
        tabs={[{ id: "credits", label: "SMS credits", count: TRANSACTIONS.length }, { id: "cash", label: "Cash ledger", count: ledger.length }]} />
      {tab === "credits" ? (<>
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          <StatCard label="Total spent" value={fmtGhs(paid.reduce((a, t) => a + t.amount, 0))} icon={Receipt} tone="brand" />
          <StatCard label="Credits purchased" value={fmtInt(paid.reduce((a, t) => a + t.units, 0))} icon={WalletIcon} tone="green" />
          <StatCard label="Transactions" value={TRANSACTIONS.length} icon={CreditCard} tone="navy" />
        </div>
        <DataTable columns={columns} rows={TRANSACTIONS} pageSize={10} searchKeys={["id", "package", "method", "status"]} emptyIcon={Receipt} />
      </>) : (<>
        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Cash balance" value={fmtGhs(cash)} icon={Banknote} tone="brand" />
          <StatCard label="Topped up" value={fmtGhs(sum("top-up"))} icon={ArrowDownLeft} tone="green" />
          <StatCard label="Service charges" value={fmtGhs(sum("service"))} icon={ArrowUpRight} tone="amber" />
          <StatCard label="Refunds" value={fmtGhs(sum("refund"))} icon={RotateCcw} tone="navy" />
        </div>
        <DataTable columns={cashColumns} rows={rows} pageSize={10} searchKeys={["memo", "kind", "type"]} emptyIcon={Banknote}
          emptyTitle="No cash activity yet" emptyMessage="Top up your cash balance to buy growth orders, SMS numbers and email codes." />
      </>)}
    </>
  );
}

const LIVE_SMS_TIERS = [
  {
    name: "Pay-as-you-go",
    units: 1000,
    discount: 0,
    popular: false,
    features: ["Instant TxtConnect Ghana delivery", "Custom Sender ID (up to 11 chars)", "Pay directly from GHS wallet", "Real-time delivery status"],
  },
  {
    name: "Growth Volume",
    units: 5000,
    discount: 0.05,
    popular: true,
    features: ["5% effective volume savings", "Priority Ghana & international routing", "CSV Bulk SMS & Quick SMS", "Full API v2 & webhook access"],
  },
  {
    name: "Business Volume",
    units: 25000,
    discount: 0.10,
    popular: false,
    features: ["10% effective volume savings", "Dedicated Sender ID support", "Contact groups & templates", "Delivery analytics & CSV export"],
  },
  {
    name: "Enterprise",
    units: 100000,
    discount: 0.15,
    popular: false,
    features: ["15% effective volume savings", "Custom wholesale rate review", "Priority SLA & account support", "High-throughput API concurrency"],
  },
];

export function Pricing() {
  const { cash } = useWallet();
  const [rate, setRate] = useState(0.04);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [calcCount, setCalcCount] = useState("250");
  const [calcSegs, setCalcSegs] = useState("1");

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    let alive = true;
    supabase.from("reseller_settings").select("sms_rate_ghs").eq("id", 1).maybeSingle().then(({ data }) => {
      if (!alive) return;
      if (data?.sms_rate_ghs != null) setRate(Number(data.sms_rate_ghs));
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const recipientsNum = Math.max(0, Number(calcCount) || 0);
  const segsNum = Math.max(1, Number(calcSegs) || 1);
  const totalSegs = recipientsNum * segsNum;
  const estCost = totalSegs * rate;
  const affordableSms = rate > 0 ? Math.floor(cash / rate) : 0;

  return (
    <>
      <PageHeader
        title="SMS Pricing"
        subtitle="Live pay-as-you-go TxtConnect SMS rates billed straight from your GHS wallet."
        actions={<Button as={Link} to="/app/wallet" icon={WalletIcon}>Top up wallet ({fmtGhs(cash)})</Button>}
      />

      {/* Live Rate & Interactive Cost Calculator */}
      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card className="on-night nb-night border-white/10 text-white">
          <CardBody className="flex h-full flex-col justify-between p-6">
            <div>
              <Badge tone="green">TxtConnect Live Rate</Badge>
              <p className="mt-4 text-xs text-white/60">Current base rate per SMS segment</p>
              <p className="mt-1 font-display text-4xl font-bold tracking-tight text-white tabular">
                {loading ? "…" : fmtGhs(rate)}
              </p>
              <p className="mt-1.5 text-xs text-white/60">160 GSM chars or 70 Unicode chars per segment</p>
            </div>
            <div className="mt-5 border-t border-white/10 pt-4 text-xs text-white/75">
              Your wallet ({fmtGhs(cash)}) can send up to{" "}
              <strong className="font-mono text-white">{fmtInt(affordableSms)} SMS</strong> right now.
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="SMS cost calculator" subtitle="Estimate your exact GHS cost before sending" />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <Field label="Recipients">
              <Input type="number" min="1" value={calcCount} onChange={(e) => setCalcCount(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Segments per message">
              <Select value={calcSegs} onChange={(e) => setCalcSegs(e.target.value)}>
                <option value="1">1 segment (≤160 chars)</option>
                <option value="2">2 segments (≤306 chars)</option>
                <option value="3">3 segments (≤459 chars)</option>
                <option value="4">4 segments (≤612 chars)</option>
              </Select>
            </Field>
            <div className="flex flex-col justify-center rounded-xl border border-line bg-surface-muted/70 px-4 py-3">
              <span className="text-[11px] font-medium uppercase tracking-wide text-navy-500">Estimated total</span>
              <span className="mt-0.5 font-mono text-2xl font-bold text-brand-700">{fmtGhs(estCost)}</span>
              <span className="text-[11px] text-navy-500">{fmtInt(totalSegs)} total segments</span>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Volume Pricing Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {LIVE_SMS_TIERS.map((p) => {
          const eff = rate * (1 - p.discount);
          const total = eff * p.units;
          return (
            <Card key={p.name} className={`flex flex-col justify-between p-6 ${p.popular ? "border-brand-500 ring-1 ring-brand-500" : ""}`}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-navy-900">{p.name}</h3>
                  {p.popular && <Badge tone="blue">Popular</Badge>}
                </div>
                <p className="mt-2 font-display text-3xl font-extrabold text-navy-900 tabular">{fmtGhs(total)}</p>
                <p className="mt-1 font-mono text-xs text-navy-600">
                  {fmtInt(p.units)} SMS · {fmtGhs(eff)}/SMS
                </p>
                <ul className="mt-4 space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-navy-700">
                      <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <Button as={Link} to="/app/wallet" className="mt-5 w-full" variant={p.popular ? "primary" : "outline"}>
                Top up {fmtGhs(total)}
              </Button>
            </Card>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-navy-500">
        All outbound SMS are billed per delivered/accepted segment via TxtConnect; failed recipients are automatically reversed to your GHS wallet.
      </p>
    </>
  );
}
