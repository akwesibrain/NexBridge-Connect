// Admin "Reseller" console: provider settings, services & pricing, reseller orders.
// Frontend-only. All upstream traffic goes through src/services/provider.js (mock).
// The provider API key is NEVER stored or sent from the browser — see KEY_NOTICE.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, KeyRound, Link2, PlugZap, RefreshCw, Save, ShieldCheck, Wallet, Percent,
  BellRing, Layers, ListChecks, MessageSquareText, Mail, DollarSign, TrendingUp, Receipt, Coins,
  Search, Lock, CheckCircle2, XCircle, Download,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { isSupabaseConfigured } from "../../lib/supabase";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import DataTable from "../../components/ui/DataTable";
import Skeleton from "../../components/ui/Skeleton";
import { Field, Input, Select, Toggle, PasswordInput } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { fmtInt, fmtGhs, fmtDateTime, relTime } from "../../lib/format";
import { ADMIN_CUSTOMERS } from "../../data/mock";
import { SMM_CATEGORIES, EMAIL_SITE_SUGGESTIONS } from "../../data/resellerMock";
import {
  smm, sms, email, applyMarkup, setMarkup, setServiceEnabled, useResellerSettings, useHistory,
  saveProviderSettings, testProviderConnection,
} from "../../services/provider";
import { checkGatewayBalance } from "../../services/smsGateway";
import { PageRecommendationBanner } from "./Recommendations";

const MODE_BANNER = isSupabaseConfigured ? (
  <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
    <CheckCircle2 size={16} className="shrink-0" />
    <Badge tone="green">Connected to Supabase</Badge>
    <span>Provider settings, orders, and wallet debits are persisted in Postgres and proxied through Supabase Edge Functions.</span>
  </div>
) : (
  <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
    <span>Reseller console with illustrative data. Provider calls are simulated by a local mock and nothing is sent to smmlockedin.com.</span>
  </div>
);

const DEFAULT_URL = "https://smmlockedin.com/api/v2";
const ADMIN_KEY = "nxb.admin.provider.v1";
const loadCfg = () => {
  const base = { baseUrl: DEFAULT_URL, keyHint: "", keySavedAt: null, autoSync: true, syncEvery: 60, lowBalance: 500, lastSync: null };
  try { return { ...base, ...JSON.parse(localStorage.getItem(ADMIN_KEY) || "{}") }; } catch { return base; }
};
const saveCfg = (c) => { try { localStorage.setItem(ADMIN_KEY, JSON.stringify(c)); } catch { /* ignore */ } };

/** Effective markup % for a category from a live settings snapshot. */
const pctFor = (settings, cat) => {
  const o = settings.overrides?.[cat];
  return o != null && o !== "" ? Number(o) : Number(settings.global);
};
const sell2 = (cost, pct) => Math.round(applyMarkup(cost, pct) * 100) / 100;

// ─────────────────────────────────────────────────────────────────────────────
// Provider settings
// ─────────────────────────────────────────────────────────────────────────────
export function AdminProvider() {
  const toast = useToast();
  const settings = useResellerSettings();
  const [cfg, setCfg] = useState(() => (
    isSupabaseConfigured
      ? {
          baseUrl: settings.baseUrl || DEFAULT_URL,
          keyHint: settings.keyHint || "",
          keySavedAt: settings.updatedAt || null,
          autoSync: settings.autoSync ?? true,
          syncEvery: settings.syncEvery ?? 60,
          lowBalance: settings.lowBalance ?? 500,
          lastSync: loadCfg().lastSync,
        }
      : loadCfg()
  ));
  const [keyDraft, setKeyDraft] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [testing, setTesting] = useState(false);
  const [conn, setConn] = useState(null); // { ok, at, ms, msg }
  const [bal, setBal] = useState(null);
  const [balLoading, setBalLoading] = useState(true);
  const [txtBal, setTxtBal] = useState(null);
  const [txtLoading, setTxtLoading] = useState(true);
  const [markupDraft, setMarkupDraft] = useState(String(settings.global));
  const [dirty, setDirty] = useState(false);

  useEffect(() => { setMarkupDraft(String(settings.global)); }, [settings.global]);
  useEffect(() => {
    if (!isSupabaseConfigured || dirty) return;
    setCfg((c) => ({
      ...c,
      baseUrl: settings.baseUrl || DEFAULT_URL,
      keyHint: settings.keyHint || "",
      keySavedAt: settings.updatedAt || c.keySavedAt,
      autoSync: settings.autoSync ?? true,
      syncEvery: settings.syncEvery ?? 60,
      lowBalance: settings.lowBalance ?? 500,
    }));
  }, [settings.baseUrl, settings.keyHint, settings.updatedAt, settings.autoSync, settings.syncEvery, settings.lowBalance, dirty]);

  const patch = (p) => { setCfg((c) => ({ ...c, ...p })); setDirty(true); };

  const refreshBalance = useCallback(async (silent) => {
    setBalLoading(true);
    const r = await smm.balance();
    setBalLoading(false);
    if (r.error) { toast.error(`Balance: ${r.error}`); return; }
    setBal({ amount: Number(r.balance), currency: r.currency, at: new Date().toISOString() });
    if (!silent) toast.success("Upstream balance refreshed");
  }, [toast]);
  const refreshTxtBalance = useCallback(async (silent) => {
    setTxtLoading(true);
    const r = await checkGatewayBalance();
    setTxtLoading(false);
    if (r?.error) {
      if (!silent) toast.error(`TxtConnect: ${r.error}`);
      setTxtBal({ error: r.error, at: new Date().toISOString() });
      return;
    }
    setTxtBal({ sms: Number(r.sms ?? 0), ms: r.ms, at: new Date().toISOString() });
    if (!silent) toast.success(`TxtConnect connected · ${fmtInt(r.sms ?? 0)} SMS units`);
  }, [toast]);
  useEffect(() => { refreshBalance(true); refreshTxtBalance(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const saveKey = async () => {
    const k = keyDraft.trim();
    if (k.length < 16) return toast.error("API key looks too short (min 16 characters)");
    setSavingKey(true);
    await new Promise((r) => setTimeout(r, 700)); // simulated server round-trip
    // Only a masked hint is kept for display. The real key would be POSTed to the backend.
    const next = { ...cfg, keyHint: `${"•".repeat(8)}${k.slice(-4)}`, keySavedAt: new Date().toISOString() };
    setCfg(next); saveCfg(next); setKeyDraft(""); setSavingKey(false);
    toast.success("API key saved (simulated). It is not stored in this browser.");
  };

  const testConnection = async () => {
    if (!isSupabaseConfigured && !cfg.keyHint && !keyDraft.trim()) return toast.error("Save an API key before testing the connection");
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(cfg.baseUrl)) return toast.error("Base URL must be a valid https:// URL");
    setTesting(true);
    const r = await testProviderConnection();
    setTesting(false);
    const at = new Date().toISOString();
    if (!r.ok || r.error) {
      const msg = r.error || "Connection failed";
      setConn({ ok: false, at, ms: r.ms, msg });
      return toast.error(`Connection failed: ${msg}`);
    }
    if (r.balance != null) {
      setBal({ amount: Number(r.balance), currency: r.currency, at });
    }
    setConn({ ok: true, at, ms: r.ms, msg: r.balance != null ? `Balance ${fmtGhs(r.balance)}` : "Connected" });
    toast.success(`Connected in ${r.ms} ms`);
  };

  const saveAll = async () => {
    const pct = Number(markupDraft);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) return toast.error("Markup must be between 0 and 500%");
    if (!(Number(cfg.lowBalance) >= 0)) return toast.error("Low-balance threshold must be 0 or more");
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(cfg.baseUrl)) return toast.error("Base URL must be a valid https:// URL");
    setSavingAll(true);
    const res = await saveProviderSettings({
      baseUrl: cfg.baseUrl,
      global: pct,
      autoSync: cfg.autoSync,
      syncEvery: Number(cfg.syncEvery),
      lowBalance: Number(cfg.lowBalance),
    });
    setSavingAll(false);
    if (res?.error) return toast.error(`Save failed: ${res.error}`);
    if (!isSupabaseConfigured) saveCfg(cfg);
    setDirty(false);
    toast.success("Provider settings saved. Customer prices now use the new markup.");
  };

  const low = bal && bal.amount < Number(cfg.lowBalance || 0);
  const pctNum = Number(markupDraft) || 0;
  const overrideCount = Object.keys(settings.overrides || {}).length;

  return (
    <>
      <PageHeader title="Provider settings" subtitle="Upstream connection, balance and markup for reseller services."
        actions={<Button icon={Save} loading={savingAll} onClick={saveAll}>{dirty || String(settings.global) !== markupDraft ? "Save changes" : "Save"}</Button>} />
      <PageRecommendationBanner categories={["liquidity", "pricing"]} />
      {MODE_BANNER}

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
        <ShieldCheck size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">The provider API key is stored server-side only.</p>
          <p className="mt-0.5 text-brand-700">
            {isSupabaseConfigured ? (
              <>
                <code className="font-mono text-xs">SMMLOCKEDIN_API_KEY</code> is managed as an encrypted Supabase Edge Function secret
                (<code className="font-mono text-xs">supabase secrets set SMMLOCKEDIN_API_KEY=...</code>) and attached server-side by{" "}
                <code className="font-mono text-xs">reseller-proxy</code> and <code className="font-mono text-xs">reseller-v2</code>. The browser never calls smmlockedin.com and never receives the key.
              </>
            ) : (
              <>
                Once the backend exists, the key you enter here is sent once to the NexBridge server, encrypted at rest and attached to upstream
                requests there. The browser never calls smmlockedin.com and never receives the key back; it only shows a masked hint.
              </>
            )}
          </p>
        </div>
      </div>

      {low && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <BellRing size={16} className="shrink-0" />
          Upstream balance {fmtGhs(bal.amount)} is below your alert threshold of {fmtGhs(cfg.lowBalance)}. Top up the provider account to avoid failed orders.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Connection */}
        <Card className="lg:col-span-2">
          <CardHeader title="Connection" subtitle="smmlockedin.com API v2 · POST form-encoded · JSON responses · GHS"
            action={conn ? <Badge tone={conn.ok ? "green" : "red"}>{conn.ok ? "Connected" : "Failed"}</Badge> : <Badge tone="gray">Not tested</Badge>} />
          <CardBody className="space-y-4">
            <Field label="Base URL" hint="All actions (services, add, status, sms_buy, email_buy…) are POSTed here by the backend.">
              <div className="relative">
                <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-500" />
                <Input className="pl-9 font-mono text-[13px]" value={cfg.baseUrl} onChange={(e) => patch({ baseUrl: e.target.value })} />
              </div>
            </Field>
            {isSupabaseConfigured ? (
              <Field label="API key (Supabase Secret)" hint="Rotate or set the upstream key via the Supabase CLI or Dashboard Edge Function Secrets.">
                <div className="rounded-lg border border-[#ebe3d8] bg-surface-muted px-3 py-2.5 text-xs text-navy-700">
                  <div className="flex items-center gap-2 font-medium text-navy-900">
                    <KeyRound size={14} className="text-brand-600" />
                    <span>Managed as Supabase Edge Function secret</span>
                    <Badge tone="green">Server-side</Badge>
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-navy-700">
                    supabase secrets set SMMLOCKEDIN_API_KEY=&lt;your-provider-key&gt;
                  </p>
                </div>
              </Field>
            ) : (
              <Field label="API key"
                hint={cfg.keyHint ? `Saved ${relTime(cfg.keySavedAt)} · current key ${cfg.keyHint}. Enter a new key to rotate it.` : "No key saved yet. Paste the key from your smmlockedin.com account."}>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex-1">
                    <PasswordInput value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} autoComplete="off" spellCheck={false}
                      placeholder={cfg.keyHint || "Paste provider API key"} className="font-mono text-[13px]" aria-label="Provider API key" />
                  </div>
                  <Button variant="outline" icon={KeyRound} loading={savingKey} onClick={saveKey} disabled={!keyDraft.trim()}>Save key</Button>
                </div>
              </Field>
            )}
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface-muted p-3">
              <Button variant="subtle" icon={PlugZap} loading={testing} onClick={testConnection}>Test connection</Button>
              {conn ? (
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", conn.ok ? "text-emerald-700" : "text-red-700")}>
                  {conn.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {conn.ok ? "OK" : "Error"} · {conn.msg} · {conn.ms} ms · {relTime(conn.at)}
                </span>
              ) : <span className="text-xs text-navy-600">Runs the <code className="font-mono">balance</code> action through the backend proxy.</span>}
            </div>
          </CardBody>
        </Card>

        {/* Balance */}
        <Card className="h-fit">
          <CardHeader title="Upstream balance" subtitle="Your reseller account at the provider"
            action={<Button size="sm" variant="ghost" icon={RefreshCw} loading={balLoading} onClick={() => refreshBalance(false)} aria-label="Refresh balance">Refresh</Button>} />
          <CardBody>
            {balLoading && !bal ? (
              <><Skeleton className="h-8 w-40" /><Skeleton className="mt-2 h-3 w-24" /></>
            ) : bal ? (
              <>
                <div className="flex items-center gap-3">
                  <span className={cn("grid h-10 w-10 place-items-center rounded-lg", low ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-600")}><Wallet size={20} /></span>
                  <div>
                    <p className="font-mono text-2xl font-semibold tracking-tight text-navy-900">{fmtGhs(bal.amount)}</p>
                    <p className="text-xs text-navy-600">{bal.currency} · updated {relTime(bal.at)}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-navy-600">
                  {low ? <span className="font-medium text-red-700">Below alert threshold</span> : <>Alert below {fmtGhs(cfg.lowBalance)}</>}
                </p>
              </>
            ) : <p className="text-sm text-navy-600">Balance unavailable.</p>}
          </CardBody>
        </Card>

        {/* Markup */}
        <Card>
          <CardHeader title="Global markup" subtitle="Customer price = provider price × (1 + markup)" />
          <CardBody className="space-y-4">
            <Field label="Markup %" hint={overrideCount ? `${overrideCount} category override${overrideCount === 1 ? "" : "s"} active — manage in Services & pricing.` : "Applies to every SMM category, SMS numbers and email inboxes without an override."}>
              <div className="relative">
                <Input type="number" min={0} max={500} step={0.5} value={markupDraft} onChange={(e) => setMarkupDraft(e.target.value)} className="pr-9" />
                <Percent size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-500" />
              </div>
            </Field>
            <div className="rounded-lg bg-surface-muted p-3 text-xs text-navy-700">
              <p className="mb-1 font-semibold text-navy-800">Example</p>
              <div className="flex justify-between"><span>Provider: 1,000 followers</span><span className="font-mono">{fmtGhs(18.5)}</span></div>
              <div className="flex justify-between"><span>Customer pays</span><span className="font-mono font-semibold text-brand-700">{fmtGhs(sell2(18.5, pctNum))}</span></div>
              <div className="flex justify-between"><span>Your profit</span><span className="font-mono">{fmtGhs(sell2(18.5, pctNum) - 18.5)}</span></div>
            </div>
            {String(settings.global) !== markupDraft && <p className="text-xs font-medium text-amber-700">Unsaved: currently {settings.global}% for customers.</p>}
          </CardBody>
        </Card>

        {/* Sync */}
        <Card>
          <CardHeader title="Service sync" subtitle="Keep the catalog in step with the provider" />
          <div className="divide-y divide-[#f6f1ea]">
            <div className="flex items-center justify-between px-5 py-4">
              <div><p className="text-sm font-medium text-navy-900">Auto-sync services</p><p className="text-xs text-navy-600">Re-fetch services, rates and min/max on a schedule</p></div>
              <Toggle checked={cfg.autoSync} onChange={(v) => patch({ autoSync: v })} label="Auto-sync services" />
            </div>
            <div className="px-5 py-4">
              <Field label="Sync interval">
                <Select value={cfg.syncEvery} disabled={!cfg.autoSync} onChange={(e) => patch({ syncEvery: Number(e.target.value) })}>
                  {[[15, "Every 15 minutes"], [60, "Every hour"], [360, "Every 6 hours"], [1440, "Daily"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </Field>
              <p className="mt-2 text-xs text-navy-600">Last sync: {cfg.lastSync ? fmtDateTime(cfg.lastSync) : "never"} · <Link to="/admin/services" className="font-medium text-brand-700 hover:underline">Sync now</Link></p>
            </div>
          </div>
        </Card>

        {/* Alerts */}
        <Card>
          <CardHeader title="Low-balance alert" subtitle="Warn admins before orders start failing" />
          <CardBody className="space-y-3">
            <Field label="Alert when upstream balance falls below (GHS)">
              <Input type="number" min={0} step={50} value={cfg.lowBalance} onChange={(e) => patch({ lowBalance: e.target.value })} />
            </Field>
            <p className="text-xs text-navy-600">Shown as a banner here; the backend will also email the billing admins.</p>
          </CardBody>
        </Card>

        {/* TxtConnect Outbound SMS Gateway */}
        <Card className="lg:col-span-3">
          <CardHeader
            title="TxtConnect SMS Gateway"
            subtitle="api.txtconnect.net · Outbound Quick SMS & Bulk SMS · TXTCONNECT_API_KEY stored server-side"
            action={
              <div className="flex items-center gap-2">
                <Badge tone={txtBal && !txtBal.error ? "green" : "amber"}>
                  {txtLoading ? "Checking…" : txtBal && !txtBal.error ? "Connected" : "Check secret"}
                </Badge>
                <Button size="sm" variant="ghost" icon={RefreshCw} loading={txtLoading} onClick={() => refreshTxtBalance(false)}>
                  Refresh units
                </Button>
              </div>
            }
          />
          <CardBody className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <MessageSquareText size={20} />
              </span>
              <div>
                <p className="text-xs font-medium text-navy-500">Available TxtConnect SMS units</p>
                {txtLoading && !txtBal ? (
                  <Skeleton className="mt-1 h-7 w-28" />
                ) : txtBal?.error ? (
                  <p className="text-sm font-medium text-red-700">{txtBal.error}</p>
                ) : (
                  <p className="font-mono text-2xl font-bold tracking-tight text-navy-900">
                    {fmtInt(txtBal?.sms ?? 0)} <span className="text-sm font-normal text-navy-500">SMS units</span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-navy-600">
              <span className="rounded-lg border border-line bg-surface-muted px-3 py-1.5 font-mono">
                Edge Function: sms-gateway
              </span>
              <span className="rounded-lg border border-line bg-surface-muted px-3 py-1.5 font-mono">
                Secret: TXTCONNECT_API_KEY (****IFXT)
              </span>
              <Button as={Link} to="/admin/pricing" size="sm" variant="outline">Configure SMS rate</Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Services & pricing
// ─────────────────────────────────────────────────────────────────────────────
function MarkupInput({ value, placeholder, onCommit, className, label }) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => { setV(value ?? ""); }, [value]);
  const commit = () => {
    const s = String(v).trim();
    if (s === String(value ?? "")) return;
    if (s !== "" && (!Number.isFinite(Number(s)) || Number(s) < 0 || Number(s) > 500)) { setV(value ?? ""); return; }
    onCommit(s === "" ? null : Number(s));
  };
  return (
    <div className={cn("relative", className)}>
      <Input type="number" min={0} max={500} value={v} placeholder={placeholder} aria-label={label}
        onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-8 pr-7 text-xs" />
      <Percent size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-navy-500" />
    </div>
  );
}

function SmmServicesTab() {
  const toast = useToast();
  const settings = useResellerSettings();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [cat, setCat] = useState("all");
  const [state, setState] = useState("all");

  const sync = useCallback(async (manual) => {
    manual ? setSyncing(true) : setLoading(true);
    const r = await smm.services();
    setLoading(false); setSyncing(false);
    if (r.error) return toast.error(`Sync failed: ${r.error}`);
    setServices(r);
    const cfg = loadCfg(); saveCfg({ ...cfg, lastSync: new Date().toISOString() });
    if (manual) toast.success(`Synced ${r.length} services from provider`);
  }, [toast]);
  useEffect(() => { sync(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const disabled = settings.disabled || [];
  const categories = useMemo(() => {
    const liveCats = [...new Set(services.map((s) => s.category).filter(Boolean))].sort();
    return liveCats.length > 0 ? liveCats : SMM_CATEGORIES;
  }, [services]);

  const rows = useMemo(() => services
    .filter((s) => cat === "all" || s.category === cat)
    .filter((s) => state === "all" || (state === "on") === !disabled.includes(s.service))
    .map((s) => {
      const pct = pctFor(settings, s.category);
      return { ...s, id: s.service, rateNum: Number(s.rate), sellNum: sell2(s.rate, pct), pct, enabled: !disabled.includes(s.service) };
    }), [services, cat, state, settings, disabled]);

  const toggle = (s, on) => { setServiceEnabled(s.service, on); toast.info(`${on ? "Enabled" : "Disabled"} #${s.service} for customers`); };

  const columns = [
    { key: "service", header: "ID", render: (r) => <span className="font-mono text-xs text-navy-700">{r.service}</span> },
    { key: "name", header: "Service", render: (r) => <div className="min-w-[220px]"><p className={cn("font-medium", r.enabled ? "text-navy-900" : "text-navy-500 line-through")}>{r.name}</p><p className="text-xs text-navy-600">{r.category}</p></div> },
    { key: "type", header: "Type", render: (r) => <Badge tone="navy">{r.type}</Badge> },
    { key: "rateNum", header: "Provider / 1k", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.rate)}</span> },
    { key: "sellNum", header: "Sell / 1k", align: "right", render: (r) => <div><span className="font-mono text-xs font-semibold text-brand-700">{fmtGhs(r.sellNum)}</span><p className="text-[11px] text-navy-500">+{r.pct}%</p></div> },
    { key: "min", header: "Min / Max", sortable: false, render: (r) => <span className="font-mono text-xs text-navy-700">{fmtInt(r.min)} – {fmtInt(r.max)}</span> },
    { key: "refill", header: "Refill / Cancel", sortable: false, render: (r) => (
      <div className="flex gap-1">
        <Badge tone={r.refill ? "green" : "gray"}>{r.refill ? "Refill" : "No refill"}</Badge>
        <Badge tone={r.cancel ? "green" : "gray"}>{r.cancel ? "Cancel" : "No cancel"}</Badge>
      </div>
    ) },
    { key: "enabled", header: "Enabled", sortable: false, align: "right", render: (r) => <Toggle checked={r.enabled} onChange={(v) => toggle(r, v)} label={`Enable service ${r.service}`} /> },
  ];

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Category markup" subtitle={`Leave blank to use the global ${settings.global}%. Changes apply to customer prices immediately.`}
          action={<Button as={Link} to="/admin/provider" size="sm" variant="ghost">Global markup</Button>} />
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const o = settings.overrides?.[c];
            return (
              <div key={c} className="flex items-center justify-between gap-3 rounded-lg border border-[#f3ece3] px-3 py-2">
                <div className="min-w-0"><p className="truncate text-sm font-medium text-navy-900" title={c}>{c}</p><p className="text-[11px] text-navy-500">{o != null ? "Override" : "Global"} · {pctFor(settings, c)}%</p></div>
                <MarkupInput className="w-24" value={o} placeholder={String(settings.global)} label={`${c} markup`}
                  onCommit={(v) => { setMarkup(v, c); toast.success(v == null ? `${c} now uses global markup` : `${c} markup set to ${v}%`); }} />
              </div>
            );
          })}
        </CardBody>
      </Card>

      <DataTable columns={columns} rows={rows} loading={loading || syncing} pageSize={10} dense
        searchKeys={["name", "category", "type", "service"]} emptyIcon={Layers} emptyTitle="No services match"
        toolbar={(
          <div className="flex flex-wrap items-center gap-2">
            <Select className="h-9 w-44 text-xs" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
              <option value="all">All categories ({categories.length})</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select className="h-9 w-32 text-xs" value={state} onChange={(e) => setState(e.target.value)} aria-label="Enabled state">
              <option value="all">All states</option><option value="on">Enabled</option><option value="off">Disabled</option>
            </Select>
            <Button size="sm" icon={RefreshCw} loading={syncing} onClick={() => sync(true)}>Sync now</Button>
          </div>
        )} />
    </div>
  );
}

function SmsPricesTab() {
  const toast = useToast();
  const settings = useResellerSettings();
  const [services, setServices] = useState([]);
  const [svc, setSvc] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const pct = pctFor(settings, "sms");

  useEffect(() => {
    let live = true;
    sms.services().then((r) => {
      if (!live) return;
      if (r.error) { toast.error(r.error); setLoading(false); return; }
      setServices(r); setSvc((s) => s || r[0]?.service || "");
    });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!svc) return;
    let live = true;
    setLoading(true);
    sms.countries(svc).then((r) => {
      if (!live) return;
      setLoading(false);
      if (r.error) { toast.error(r.error); setRows([]); return; }
      setRows(r.map((x) => ({ ...x, id: x.country, cost: Number(x.price) })));
    });
    return () => { live = false; };
  }, [svc]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = rows.map((r) => {
    const sell = sell2(r.cost, pct);
    const stockNum = r.stock ?? r.count;
    const inStock = r.in_stock !== undefined ? Boolean(r.in_stock) : Number(stockNum || 0) > 0;
    return { ...r, sell, profit: Math.round((sell - r.cost) * 100) / 100, stockNum, inStock };
  });
  const columns = [
    { key: "name", header: "Country", render: (r) => <div className="flex items-center gap-2"><span className="font-mono text-[11px] uppercase text-navy-500">{r.country}</span><span className="font-medium text-navy-900">{r.name}</span>{r.best && <Badge tone="green">Best</Badge>}</div> },
    { key: "inStock", header: "Stock", align: "right", render: (r) => r.inStock ? (r.stockNum != null ? fmtInt(r.stockNum) : <Badge tone="green">In stock</Badge>) : <Badge tone="red">Out</Badge> },
    { key: "success_rate", header: "Success", align: "right", render: (r) => r.success_rate != null ? `${r.success_rate}%` : "—" },
    { key: "score", header: "Score", align: "right", render: (r) => <span className="font-mono text-xs">{r.score ?? "—"}</span> },
    { key: "cost", header: "Cost", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.cost)}</span> },
    { key: "sell", header: "Sell", align: "right", render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{fmtGhs(r.sell)}</span> },
    { key: "profit", header: "Profit", align: "right", render: (r) => <span className="font-mono text-xs text-emerald-700">{fmtGhs(r.profit)}</span> },
  ];
  const cur = services.find((s) => s.service === svc);
  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <Field label="Service" className="sm:w-72">
            <Select value={svc} onChange={(e) => setSvc(e.target.value)} disabled={!services.length}>
              {services.map((s) => (
                <option key={s.service} value={s.service}>
                  {s.name}{s.price_from != null ? ` · from ${fmtGhs(s.price_from)}` : ` (${s.service})`}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="SMS markup override" className="sm:w-48" hint={`Effective ${pct}%`}>
            <MarkupInput value={settings.overrides?.sms} placeholder={String(settings.global)} label="SMS markup"
              onCommit={(v) => { setMarkup(v, "sms"); toast.success(v == null ? "SMS uses global markup" : `SMS markup set to ${v}%`); }} />
          </Field>
          {cur && cur.count != null && <p className="text-xs text-navy-600 sm:ml-auto">{fmtInt(cur.count)} numbers in stock across all countries</p>}
        </CardBody>
      </Card>
      <DataTable columns={columns} rows={data} loading={loading} pageSize={15} dense searchKeys={["name", "country"]} emptyIcon={MessageSquareText} />
    </div>
  );
}

function EmailPricesTab() {
  const toast = useToast();
  const settings = useResellerSettings();
  const [site, setSite] = useState("discord.com");
  const [shown, setShown] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const pct = pctFor(settings, "email");

  const load = async (s = site) => {
    const q = String(s).trim().toLowerCase();
    if (!q) return toast.error("Enter a site, e.g. discord.com");
    setLoading(true);
    const r = await email.domains(q);
    setLoading(false);
    if (r.error) { toast.error(r.error); return; }
    setShown(q); setRows(r.map((d) => ({ ...d, id: d.domain, cost: Number(d.price) })));
  };
  useEffect(() => { load("discord.com"); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const data = rows.map((r) => {
    const sell = sell2(r.cost, pct);
    const stockNum = r.stock ?? r.count;
    const inStock = r.in_stock !== undefined ? Boolean(r.in_stock) : Number(stockNum || 0) > 0;
    return { ...r, sell, profit: Math.round((sell - r.cost) * 100) / 100, stockNum, inStock };
  });
  const columns = [
    { key: "domain", header: "Domain", render: (r) => <span className="font-mono text-sm text-navy-900">@{r.domain}</span> },
    { key: "inStock", header: "Stock", align: "right", render: (r) => r.inStock ? (r.stockNum != null ? fmtInt(r.stockNum) : <Badge tone="green">In stock</Badge>) : <Badge tone="red">Out</Badge> },
    { key: "cost", header: "Cost", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.cost)}</span> },
    { key: "sell", header: "Sell", align: "right", render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{fmtGhs(r.sell)}</span> },
    { key: "profit", header: "Profit", align: "right", render: (r) => <span className="font-mono text-xs text-emerald-700">{fmtGhs(r.profit)}</span> },
  ];
  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <form className="flex flex-1 gap-2 sm:max-w-md" onSubmit={(e) => { e.preventDefault(); load(); }}>
            <Field label="Site" className="flex-1">
              <Input list="nxb-email-sites" value={site} onChange={(e) => setSite(e.target.value)} placeholder="discord.com" />
              <datalist id="nxb-email-sites">{EMAIL_SITE_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Button type="submit" variant="outline" icon={Search} loading={loading} className="self-end">Load</Button>
          </form>
          <Field label="Email markup override" className="sm:w-48" hint={`Effective ${pct}%`}>
            <MarkupInput value={settings.overrides?.email} placeholder={String(settings.global)} label="Email markup"
              onCommit={(v) => { setMarkup(v, "email"); toast.success(v == null ? "Email uses global markup" : `Email markup set to ${v}%`); }} />
          </Field>
        </CardBody>
      </Card>
      {shown && <p className="text-xs text-navy-600">Domains for <span className="font-mono font-medium text-navy-800">{shown}</span></p>}
      <DataTable columns={columns} rows={data} loading={loading} searchable={false} pageSize={12} dense emptyIcon={Mail} emptyTitle="No domains" />
    </div>
  );
}

export function AdminResellerServices() {
  const [tab, setTab] = useState("smm");
  return (
    <>
      <PageHeader title="Services & pricing" subtitle="Provider catalog, sell prices and markup overrides." />
      <PageRecommendationBanner categories={["pricing"]} />
      {MODE_BANNER}
      <Tabs className="mb-5" value={tab} onChange={setTab}
        tabs={[{ id: "smm", label: "SMM services" }, { id: "sms", label: "SMS numbers" }, { id: "email", label: "Email codes" }]} />
      {tab === "smm" && <SmmServicesTab />}
      {tab === "sms" && <SmsPricesTab />}
      {tab === "email" && <EmailPricesTab />}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Reseller orders
// ─────────────────────────────────────────────────────────────────────────────
const FALLBACK_ORG = "Customer";
const orgFor = (id, liveFrom) => {
  if (Number(id) > liveFrom) return FALLBACK_ORG;
  const n = Number(String(id).replace(/\D/g, "")) || 0;
  return ADMIN_CUSTOMERS.length ? ADMIN_CUSTOMERS[(n * 7) % ADMIN_CUSTOMERS.length].org : FALLBACK_ORG;
};
const r2 = (n) => Math.round(Number(n) * 100) / 100;
const REFUNDED = new Set(["refunded", "cancelled", "failed"]);
const PRODUCT_TONE = { smm: "navy", sms: "amber", email: "green" };
const PRODUCT_LABEL = { smm: "SMM", sms: "SMS", email: "Email" };

export function AdminResellerOrders() {
  const smmH = useHistory("smm");
  const smsH = useHistory("sms");
  const emailH = useHistory("email");
  const [product, setProduct] = useState("all");
  const [status, setStatus] = useState("all");

  const all = useMemo(() => {
    const out = [];
    for (const o of smmH) {
      const total = (o.quantity || 0) * (o.runs || 1) || 1;
      const delivered = o.status === "Partial" || o.status === "Canceled" ? Math.max(0, total - Number(o.remains || 0)) / total : 1;
      const cost = r2(o.cost * delivered), sell = r2(o.sell * delivered);
      const org = isSupabaseConfigured ? (o.org_name || o.user_email || "Customer") : orgFor(o.order, 23600);
      out.push({ id: `smm-${o.order}`, ref: `#${o.order}`, product: "smm", org, item: o.name, detail: `${fmtInt(o.quantity)}${o.runs > 1 ? ` × ${o.runs} runs` : ""} · ${o.category}`, cost, sell, profit: r2(sell - cost), status: o.status, created_at: o.created_at });
    }
    for (const o of smsH) {
      const void_ = REFUNDED.has(o.status); // refunded/retried orders: charge reversed or carried to the retry
      const cost = void_ ? 0 : r2(o.cost), sell = void_ ? 0 : r2(o.sell);
      const org = isSupabaseConfigured ? (o.org_name || o.user_email || "Customer") : orgFor(o.parent_id || o.id, 71100);
      out.push({ id: `sms-${o.id}`, ref: `#${o.id}`, product: "sms", org, item: `${o.service_name} number`, detail: `${o.country_name} · ${o.number}${o.retry_id ? ` · retried → #${o.retry_id}` : ""}`, cost, sell, profit: r2(sell - cost), status: o.status, created_at: o.created_at });
    }
    for (const o of emailH) {
      const void_ = REFUNDED.has(o.status);
      const cost = void_ ? 0 : r2(o.cost), sell = void_ ? 0 : r2(o.sell);
      const org = isSupabaseConfigured ? (o.org_name || o.user_email || "Customer") : orgFor(o.id, 52100);
      out.push({ id: `email-${o.id}`, ref: `#${o.id}`, product: "email", org, item: `Inbox for ${o.site}`, detail: o.email, cost, sell, profit: r2(sell - cost), status: o.status, created_at: o.created_at });
    }
    return out.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [smmH, smsH, emailH]);

  const statuses = useMemo(() => [...new Set(all.filter((r) => product === "all" || r.product === product).map((r) => r.status))].sort(), [all, product]);
  const rows = all.filter((r) => (product === "all" || r.product === product) && (status === "all" || r.status === status));
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const revenue = sum("sell"), cost = sum("cost"), profit = revenue - cost;

  const columns = [
    { key: "created_at", header: "Date", render: (r) => <span className="whitespace-nowrap text-xs text-navy-700" title={fmtDateTime(r.created_at)}>{relTime(r.created_at)}</span> },
    { key: "org", header: "Customer", render: (r) => <span className="font-medium text-navy-900">{r.org}</span> },
    { key: "item", header: "Product", render: (r) => (
      <div className="min-w-[220px]">
        <div className="flex items-center gap-2"><Badge tone={PRODUCT_TONE[r.product]}>{PRODUCT_LABEL[r.product]}</Badge><span className="font-mono text-[11px] text-navy-500">{r.ref}</span></div>
        <p className="mt-0.5 text-sm text-navy-900">{r.item}</p>
        <p className="truncate text-xs text-navy-600">{r.detail}</p>
      </div>
    ) },
    { key: "cost", header: "Cost", align: "right", render: (r) => <span className="font-mono text-xs">{fmtGhs(r.cost)}</span> },
    { key: "sell", header: "Sell", align: "right", render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{fmtGhs(r.sell)}</span> },
    { key: "profit", header: "Profit", align: "right", render: (r) => <span className={cn("font-mono text-xs font-semibold", r.profit > 0 ? "text-emerald-700" : "text-navy-500")}>{fmtGhs(r.profit)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
  ];

  const exportOrdersCsv = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["Date", "Customer", "Product", "Ref", "Item", "Detail", "Cost GHS", "Sell GHS", "Profit GHS", "Status"];
    const lines = [
      headers.map(esc).join(","),
      ...rows.map((r) => [r.created_at, r.org, r.product, r.ref, r.item, r.detail, r.cost, r.sell, r.profit, r.status].map(esc).join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexbridge-reseller-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader title="Reseller orders" subtitle="SMM orders, SMS numbers and email inboxes bought by customers."
        actions={rows.length > 0 ? <Button variant="outline" size="sm" icon={Download} onClick={exportOrdersCsv}>Export CSV</Button> : null} />
      <PageRecommendationBanner categories={["operations"]} />
      {MODE_BANNER}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Revenue" value={fmtGhs(revenue)} icon={DollarSign} tone="brand" hint="net of refunds" />
        <StatCard label="Provider cost" value={fmtGhs(cost)} icon={Coins} tone="navy" />
        <StatCard label="Profit" value={fmtGhs(profit)} icon={TrendingUp} tone="green" hint={revenue ? `${((profit / revenue) * 100).toFixed(1)}% margin` : undefined} />
        <StatCard label="Orders" value={fmtInt(rows.length)} icon={Receipt} tone="amber" hint={`${rows.filter((r) => REFUNDED.has(String(r.status).toLowerCase()) || r.status === "Canceled").length} refunded/cancelled`} />
      </div>
      <DataTable columns={columns} rows={rows} pageSize={12} searchKeys={["org", "item", "detail", "ref", "status"]}
        emptyIcon={ListChecks} emptyTitle="No orders match these filters"
        toolbar={(
          <div className="flex flex-wrap items-center gap-2">
            <Select className="h-9 w-36 text-xs" value={product} onChange={(e) => { setProduct(e.target.value); setStatus("all"); }} aria-label="Product">
              <option value="all">All products</option><option value="smm">SMM orders</option><option value="sms">SMS numbers</option><option value="email">Email codes</option>
            </Select>
            <Select className="h-9 w-36 text-xs" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="all">All statuses</option>
              {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
        )} />
      <p className="mt-3 flex items-center gap-1.5 text-xs text-navy-600"><Lock size={12} /> Cost and sell are net of refunds: partial/cancelled SMM orders count only the delivered share; refunded SMS/email count as zero.</p>
    </>
  );
}
