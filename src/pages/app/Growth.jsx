// Growth / SMM reseller pages — New order, My orders, Refills.
// All data flows through src/services/provider.js (mock today, backend later).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search, TrendingUp, RefreshCw, RotateCcw, XCircle, CheckCircle2, Wallet, AlertTriangle,
  ListOrdered, Repeat, ShoppingBag, Droplets, Info, ArrowRight, Sparkles, Star, ShieldCheck,
  SlidersHorizontal, ChevronDown, Zap,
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
import { Field, Input, Select, Textarea, Toggle } from "../../components/ui/Field";
import ServiceLogo from "../../components/ServiceLogo";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { cn } from "../../lib/cn";
import { fmtGhs, fmtInt, fmtDateTime, relTime } from "../../lib/format";
import {
  decodeHtml, isSlowCategory, isDigitalStoreItem, PLATFORM_FILTERS, matchesPlatform,
  loadFavorites, saveFavorites,
} from "../../lib/catalogHelpers";
import { useWallet } from "../../lib/wallet.jsx";
import {
  smm, applyMarkup, getMarkup, sellPrice, quoteSmm, isServiceEnabled, useResellerSettings, useHistory,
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

function detectPlatformCode(svc) {
  const txt = `${svc?.category || ""} ${svc?.name || ""}`.toLowerCase();
  if (txt.includes("tiktok")) return "tt";
  if (txt.includes("instagram")) return "ig";
  if (txt.includes("youtube") || txt.includes("adsense")) return "yt";
  if (txt.includes("facebook")) return "fb";
  if (txt.includes("telegram")) return "tg";
  if (txt.includes("twitter") || /\bx\s*-/.test(txt)) return "tw";
  if (txt.includes("whatsapp")) return "wa";
  if (txt.includes("spotify")) return "sp";
  if (txt.includes("discord")) return "ds";
  if (txt.includes("snapchat")) return "sc";
  return null;
}

function qtyPresetsFor(svc) {
  if (!svc) return [];
  const min = Math.max(1, Number(svc.min) || 1);
  const max = Math.max(min, Number(svc.max) || 100000);
  const candidates = [min, 250, 500, 1000, 2500, 5000, 10000];
  return [...new Set(candidates.filter((n) => n >= min && n <= max))].slice(0, 5);
}

/* ───────────────────────────── New SMM Order Studio ───────────────────────────── */
export function NewOrder() {
  useResellerSettings(); // re-render when markup / enabled services change
  const toast = useToast();
  const { user } = useAuth();
  const { cash, debit, credit } = useWallet();

  const [services, setServices] = useState(null);
  const [loadError, setLoadError] = useState(null);

  // Studio Filters
  const [platform, setPlatform] = useState("all");
  const [subCat, setSubCat] = useState("all");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState("cheapest");
  const [refillOnly, setRefillOnly] = useState(false);
  const [cancelOnly, setCancelOnly] = useState(false);
  const [under5Only, setUnder5Only] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const [hideSlow, setHideSlow] = useState(true);
  const [limit, setLimit] = useState(40);
  const [favs, setFavs] = useState(() => loadFavorites(user?.id, "smm"));

  // Active Order Ticket state
  const [svcId, setSvcId] = useState(null);
  const [form, setForm] = useState({});
  const [drip, setDrip] = useState(false);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(null);

  const loadServices = () => {
    setServices(null);
    setLoadError(null);
    smm.services().then((res) => {
      if (res?.error) {
        setLoadError(res.error);
        setServices([]);
      } else {
        const list = (Array.isArray(res) ? res : [])
          .filter((s) => isServiceEnabled(s.service))
          .map((s) => ({
            ...s,
            cleanName: decodeHtml(s.name),
            cleanCategory: decodeHtml(s.category),
            platformCode: detectPlatformCode(s),
            sellRate: applyMarkup(s.rate, getMarkup(s.category)),
          }));
        setServices(list);
        const firstGood = list.find((s) => !isSlowCategory(s.category) && !isDigitalStoreItem(s)) || list[0];
        if (firstGood) {
          setSvcId((prev) => prev ?? firstGood.service);
        }
      }
    });
  };
  useEffect(loadServices, []);

  const toggleFav = (e, id) => {
    e?.stopPropagation?.();
    const key = String(id);
    const next = favs.includes(key) ? favs.filter((x) => x !== key) : [...favs, key];
    setFavs(next);
    saveFavorites(user?.id, "smm", next);
  };

  // Base non-digital-store social growth catalog
  const catalog = useMemo(() => {
    if (!services) return [];
    return services.filter((s) => !(hideSlow && isSlowCategory(s.category)));
  }, [services, hideSlow]);

  // Subcategories dynamically scoped to active platform
  const subCategories = useMemo(() => {
    const set = new Set();
    for (const s of catalog) {
      if (matchesPlatform(s, platform)) set.add(s.cleanCategory);
    }
    return [...set].sort();
  }, [catalog, platform]);

  const visible = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = catalog.filter((s) => {
      if (!matchesPlatform(s, platform)) return false;
      if (subCat !== "all" && s.cleanCategory !== subCat) return false;
      if (refillOnly && !s.refill) return false;
      if (cancelOnly && !s.cancel) return false;
      if (under5Only && s.sellRate > 5) return false;
      if (favOnly && !favs.includes(String(s.service))) return false;
      if (!query) return true;
      return (
        s.cleanName.toLowerCase().includes(query) ||
        s.cleanCategory.toLowerCase().includes(query) ||
        String(s.service).includes(query) ||
        String(s.type || "").toLowerCase().includes(query)
      );
    });

    const sorted = [...list];
    if (sortBy === "cheapest") sorted.sort((a, b) => a.sellRate - b.sellRate);
    else if (sortBy === "priciest") sorted.sort((a, b) => b.sellRate - a.sellRate);
    else sorted.sort((a, b) => Number(a.service) - Number(b.service));
    return sorted;
  }, [catalog, platform, subCat, refillOnly, cancelOnly, under5Only, favOnly, favs, q, sortBy]);

  const svc = useMemo(
    () => (services || []).find((s) => s.service === svcId) || null,
    [services, svcId]
  );
  const fields = fieldsFor(svc);
  const countField = svc ? LINE_COUNT_FIELD[svc.type] : null;
  const pkg = svc ? isPackage(svc.type) : false;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const pick = (s) => {
    setSvcId(s.service);
    setForm({ quantity: isPackage(s.type) ? "1" : String(Math.max(Number(s.min || 50), 100)) });
    setDrip(false);
    setTouched(false);
    setPlaced(null);
  };

  const quantity = !svc ? 0 : countField ? lines(form[countField]).length : pkg ? 1 : Number(form.quantity) || 0;
  const runs = drip ? Number(form.runs) || 0 : 1;
  const { sell } = quoteSmm(svc, quantity, drip ? Math.max(1, runs) : 1);
  const sellRate = svc ? applyMarkup(svc.rate, getMarkup(svc.category)) : 0;
  const insufficient = svc && sell > cash + 1e-9;
  const presets = useMemo(() => qtyPresetsFor(svc), [svc]);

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
    const memo = `SMM order · ${svc.cleanName}`;
    if (!debit(sell, memo)) { toast.error("Insufficient balance. Top up your cash wallet to continue."); return; }
    setSubmitting(true);
    const params = { service: svc.service };
    for (const f of fields) if (f !== "quantity" && form[f] != null) params[f] = String(form[f]).trim();
    if (!pkg) params.quantity = quantity;
    if (drip) { params.runs = runs; params.interval = Number(form.interval); }
    const res = await smm.add(params);
    setSubmitting(false);
    if (res?.error) {
      credit(sell, `Reversal · ${svc.cleanName} (${res.error})`);
      toast.error(`Order failed: ${res.error}. Your wallet was not charged.`);
      return;
    }
    setPlaced({ order: res.order, name: svc.cleanName, charge: sell, quantity: quantity * (drip ? runs : 1) });
    toast.success(`Order #${res.order} placed — ${fmtGhs(sell)} charged.`);
    setForm({ quantity: String(Math.max(Number(svc.min || 50), 100)) });
    setDrip(false);
    setTouched(false);
  }

  return (
    <div className="space-y-5">
      {/* ── 1. COMPACT STUDIO COMMAND BAR (NO HERO BANNER — DISTINCT FROM DIGITAL STORE) ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-bold tracking-tight text-navy-900 sm:text-2xl">SMM Order Studio</h1>
            <Badge tone="green">
              {services === null ? "Syncing…" : `${fmtInt(catalog.length)} live services`}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-navy-500">
            Select a service on the left ledger and execute immediately from the live order ticket on the right.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/app/wallet"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-navy-700 transition hover:border-brand-300 hover:bg-surface-muted"
          >
            <Wallet size={14} className="text-brand-600" />
            <span>Balance</span>
            <span className="font-mono font-bold text-navy-900">{fmtGhs(cash)}</span>
          </Link>
          <Button as={Link} to="/app/growth/refills" size="sm" variant="outline" icon={RotateCcw}>Refill Center</Button>
          <Button as={Link} to="/app/growth/orders" size="sm" variant="outline" icon={ListOrdered}>My Orders</Button>
        </div>
      </div>

      {/* ── 2. HORIZONTAL PLATFORM ICON RAIL ─────────────────────────────────────────────── */}
      <div className="nb-scroll flex items-center gap-1.5 overflow-x-auto pb-1">
        {PLATFORM_FILTERS.map((pf) => {
          const active = platform === pf.id;
          return (
            <button
              key={pf.id}
              type="button"
              onClick={() => { setPlatform(pf.id); setSubCat("all"); setLimit(40); }}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                active
                  ? "border-navy-900 bg-navy-900 text-white shadow-xs"
                  : "border-line bg-surface text-navy-700 hover:border-brand-300 hover:bg-surface-muted"
              )}
            >
              {pf.code && <ServiceLogo service={pf.code} name={pf.label} size="sm" className="!h-5 !w-5 !rounded-md" />}
              <span>{pf.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── 3. SPLIT-PANE WORKSPACE: LEFT SERVICE LEDGER + RIGHT STICKY ORDER TICKET ────── */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_410px]">
        {/* LEFT PANE: HIGH-DENSITY SERVICE ORDERBOOK */}
        <Card className="overflow-hidden">
          {/* Ledger Toolbar */}
          <div className="space-y-3 border-b border-line bg-surface-muted/40 p-4">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <Input
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setLimit(40); }}
                  placeholder="Search followers, likes, views, #ID…"
                  className="h-9 bg-surface pl-8 text-xs"
                />
              </div>
              <div className="sm:col-span-4">
                <Select
                  value={subCat}
                  onChange={(e) => { setSubCat(e.target.value); setLimit(40); }}
                  className="h-9 bg-surface text-xs"
                  aria-label="Subcategory"
                >
                  <option value="all">All subcategories ({subCategories.length})</option>
                  {subCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-9 bg-surface text-xs"
                  aria-label="Sort services"
                >
                  <option value="cheapest">Cheapest / 1k</option>
                  <option value="priciest">Highest / 1k</option>
                  <option value="id">Service ID</option>
                </Select>
              </div>
            </div>

            {/* Smart Quick-Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-navy-500">
                  <SlidersHorizontal size={12} /> Filters:
                </span>
                {[
                  { on: refillOnly, toggle: () => setRefillOnly((v) => !v), label: "Refill Guaranteed", icon: ShieldCheck },
                  { on: cancelOnly, toggle: () => setCancelOnly((v) => !v), label: "Cancelable", icon: RotateCcw },
                  { on: under5Only, toggle: () => setUnder5Only((v) => !v), label: "Under GH₵5/1k", icon: Zap },
                  { on: favOnly, toggle: () => setFavOnly((v) => !v), label: `Starred (${favs.length})`, icon: Star },
                ].map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => { f.toggle(); setLimit(40); }}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition",
                      f.on
                        ? "border-brand-600 bg-brand-50 text-brand-700"
                        : "border-line bg-surface text-navy-600 hover:bg-surface-muted"
                    )}
                  >
                    <f.icon size={11} />
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[11px] text-navy-500">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={hideSlow}
                    onChange={(e) => setHideSlow(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-line-strong accent-brand-600"
                  />
                  <span>Hide slow/broken</span>
                </label>
                <span className="font-mono font-semibold text-navy-700">{fmtInt(visible.length)} shown</span>
              </div>
            </div>
          </div>

          {/* Tabular Column Header */}
          <div className="hidden grid-cols-[minmax(0,1fr)_120px] items-center border-b border-line bg-surface-muted/20 px-4 py-2 text-[10.5px] font-semibold uppercase tracking-wider text-navy-400 sm:grid">
            <span>Service &amp; Protection</span>
            <span className="text-right">Rate / 1k</span>
          </div>

          {/* High-Density Selectable Service Rows */}
          <div className="nb-scroll max-h-[680px] divide-y divide-line-soft overflow-y-auto">
            {services === null ? (
              Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
              ))
            ) : loadError ? (
              <div className="p-8">
                <EmptyState
                  icon={AlertTriangle}
                  title="Couldn't load live services"
                  message={loadError}
                  action={<Button size="sm" variant="outline" icon={RefreshCw} onClick={loadServices}>Retry</Button>}
                />
              </div>
            ) : visible.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={Search}
                  title="No services match these filters"
                  message="Try switching platforms, clearing your search, or turning off a filter."
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setPlatform("all"); setSubCat("all"); setQ(""); setRefillOnly(false); setCancelOnly(false); setUnder5Only(false); setFavOnly(false); }}
                    >
                      Reset filters
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                {visible.slice(0, limit).map((s) => {
                  const active = s.service === svcId;
                  const starred = favs.includes(String(s.service));
                  return (
                    <div
                      key={s.service}
                      role="button"
                      tabIndex={0}
                      onClick={() => pick(s)}
                      onKeyDown={(e) => e.key === "Enter" && pick(s)}
                      className={cn(
                        "group relative flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition",
                        active
                          ? "bg-brand-50/70 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-brand-600"
                          : "hover:bg-surface-muted/60"
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="mt-0.5 shrink-0">
                          {s.platformCode ? (
                            <ServiceLogo service={s.platformCode} name={s.cleanName} size="sm" />
                          ) : (
                            <span className="grid h-7 w-7 place-items-center rounded-lg bg-surface-sunken font-mono text-[10px] font-bold text-navy-600">
                              #{String(s.service).slice(0, 3)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[10px] font-semibold text-navy-600">
                              #{s.service}
                            </span>
                            <p className={cn("truncate text-[13px] font-semibold", active ? "text-brand-800" : "text-navy-900")} title={s.cleanName}>
                              {s.cleanName}
                            </p>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-navy-500">
                            <span className="max-w-[220px] truncate">{s.cleanCategory}</span>
                            <span>·</span>
                            <span className="font-mono">{fmtInt(s.min)}–{fmtInt(s.max)}</span>
                            {s.type !== "Default" && <Badge tone="navy">{s.type}</Badge>}
                            {s.refill && <Badge tone="green">Refill</Badge>}
                            {s.cancel && <Badge tone="blue">Cancel</Badge>}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => toggleFav(e, s.service)}
                          aria-label="Star service"
                          className={cn(
                            "rounded p-1 transition",
                            starred ? "text-amber-500" : "text-navy-300 opacity-0 group-hover:opacity-100 hover:text-navy-600"
                          )}
                        >
                          <Star size={14} className={starred ? "fill-amber-400" : ""} />
                        </button>
                        <div className="min-w-[82px] text-right">
                          <p className="font-mono text-[13px] font-bold text-navy-900">{fmtRate(s.sellRate)}</p>
                          <p className="text-[10px] text-navy-400">{isPackage(s.type) ? "package" : "per 1,000"}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {visible.length > limit && (
                  <div className="p-3 text-center">
                    <Button
                      size="sm"
                      variant="outline"
                      icon={ChevronDown}
                      onClick={() => setLimit((n) => n + 50)}
                    >
                      Load more ({fmtInt(visible.length - limit)} remaining)
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </Card>

        {/* RIGHT PANE: STICKY LIVE ORDER EXECUTION TICKET */}
        <div className="space-y-4 lg:sticky lg:top-6">
          {placed && (
            <Card className="border-emerald-300 bg-emerald-50/70">
              <CardBody className="p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white">
                    <CheckCircle2 size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Order executed</p>
                      <span className="font-mono text-sm font-bold text-emerald-900">#{placed.order}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs font-medium text-emerald-950">{placed.name}</p>
                    <p className="mt-1 font-mono text-[11px] text-emerald-800">
                      {fmtInt(placed.quantity)} units · {fmtGhs(placed.charge)} charged
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <Button as={Link} to="/app/growth/orders" size="sm" iconRight={ArrowRight}>Track order</Button>
                      <Button size="sm" variant="ghost" onClick={() => setPlaced(null)}>Dismiss</Button>
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          <Card className="overflow-hidden border-line-strong shadow-pop">
            {/* Ticket Header */}
            <div className="border-b border-line bg-surface-muted/60 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-navy-500">
                  Order Ticket
                </span>
                {svc && (
                  <span className="rounded-md bg-navy-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                    #{svc.service}
                  </span>
                )}
              </div>
              {svc ? (
                <div className="mt-2.5">
                  <div className="flex items-start gap-2.5">
                    {svc.platformCode && <ServiceLogo service={svc.platformCode} name={svc.cleanName} size="sm" />}
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug text-navy-900">{svc.cleanName}</p>
                      <p className="mt-0.5 text-[11.5px] text-navy-500">{svc.cleanCategory}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Badge tone="navy">{svc.type}</Badge>
                    <Badge tone={svc.refill ? "green" : "gray"}>{svc.refill ? "Refill Guaranteed" : "No Refill"}</Badge>
                    <Badge tone={svc.cancel ? "blue" : "gray"}>{svc.cancel ? "Cancelable" : "Non-Cancelable"}</Badge>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-navy-500">Pick any service from the ledger on the left to configure your order.</p>
              )}
            </div>

            {/* Ticket Body (Live Form + Itemized Receipt) */}
            <CardBody className="p-5">
              {!svc ? (
                <EmptyState icon={TrendingUp} title="Ready to order" message="Select a service row on the left to load its rate and fields." className="py-8" />
              ) : (
                <form id="smm-order" onSubmit={submit} className="space-y-4" noValidate>
                  {fields.filter((f) => FIELD_META[f] && f !== "comments" && f !== "usernames" && f !== "groups").map((f) => (
                    <Field key={f} label={FIELD_META[f].label} required hint={FIELD_META[f].hint} error={err(f)}>
                      <Input
                        value={form[f] ?? ""}
                        onChange={set(f)}
                        placeholder={FIELD_META[f].placeholder}
                        type={f === "answer_number" ? "number" : "text"}
                        min={f === "answer_number" ? 1 : undefined}
                      />
                    </Field>
                  ))}

                  {fields.filter((f) => f === "comments" || f === "usernames" || f === "groups").map((f) => (
                    <Field
                      key={f}
                      label={FIELD_META[f].label}
                      required
                      error={err(f)}
                      hint={f === countField ? `${lines(form[f]).length} line(s) · min ${fmtInt(svc.min)}, max ${fmtInt(svc.max)}` : FIELD_META[f].hint}
                    >
                      <Textarea rows={4} value={form[f] ?? ""} onChange={set(f)} placeholder={FIELD_META[f].placeholder} />
                    </Field>
                  ))}

                  {!pkg && (
                    <div>
                      <Field
                        label={drip ? "Quantity per run" : "Quantity"}
                        required
                        error={countField ? undefined : err("quantity")}
                        hint={countField ? "Calculated automatically from line count." : `Min ${fmtInt(svc.min)} · Max ${fmtInt(svc.max)}`}
                      >
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={svc.min}
                          max={svc.max}
                          value={countField ? quantity || "" : form.quantity ?? ""}
                          onChange={set("quantity")}
                          readOnly={!!countField}
                          placeholder={String(svc.min)}
                          className={cn("font-mono", countField && "bg-surface-muted")}
                        />
                      </Field>
                      {!countField && presets.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {presets.map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setForm((f) => ({ ...f, quantity: String(n) }))}
                              className={cn(
                                "rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold transition",
                                Number(form.quantity) === n
                                  ? "border-brand-600 bg-brand-50 text-brand-700"
                                  : "border-line bg-surface-muted text-navy-600 hover:border-brand-300"
                              )}
                            >
                              {n === Number(svc.min) ? `Min (${fmtInt(n)})` : n >= 1000 ? `${n / 1000}K` : fmtInt(n)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {pkg && (
                    <p className="flex items-center gap-2 rounded-xl border border-line bg-surface-muted px-3 py-2 text-xs text-navy-700">
                      <Info size={14} className="shrink-0 text-brand-600" />
                      Fixed package — 1 order delivers the full bundle.
                    </p>
                  )}

                  {/* Drip-Feed Toggle */}
                  {!pkg && (
                    <div className="rounded-xl border border-line bg-surface-muted/40 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                          <Droplets size={14} className="text-brand-600" /> Drip-feed delivery (optional)
                        </span>
                        <Toggle checked={drip} onChange={setDrip} label="Enable drip-feed" />
                      </div>
                      {drip && (
                        <div className="mt-3 grid grid-cols-2 gap-2.5">
                          <Field label="Runs" required error={err("runs")}>
                            <Input type="number" min={2} value={form.runs ?? ""} onChange={set("runs")} placeholder="3" className="h-8 font-mono text-xs" />
                          </Field>
                          <Field label="Interval (min)" required error={err("interval")}>
                            <Input type="number" min={1} value={form.interval ?? ""} onChange={set("interval")} placeholder="30" className="h-8 font-mono text-xs" />
                          </Field>
                          {runs >= 2 && quantity > 0 && (
                            <p className="col-span-2 text-[11px] text-navy-600">
                              Total: <strong className="font-mono text-navy-900">{fmtInt(quantity * runs)}</strong> units over ~{fmtInt((runs - 1) * (Number(form.interval) || 0))} min.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Itemized Receipt Breakdown */}
                  <div className="space-y-2 rounded-xl border border-dashed border-line-strong bg-surface-muted/50 p-3.5 text-xs">
                    <Row label={pkg ? "Package price" : "Rate per 1,000"} value={fmtRate(sellRate)} />
                    <Row label="Total units" value={pkg ? "1 package" : fmtInt(quantity * (drip ? Math.max(1, runs) : 1))} />
                    <div className="flex items-baseline justify-between border-t border-dashed border-line-strong pt-2.5">
                      <span className="font-semibold text-navy-700">Total Charge</span>
                      <span className="font-display text-2xl font-bold text-navy-900 tabular">{fmtGhs(sell)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-navy-500">
                      <span>Wallet after order</span>
                      <span className={cn("font-mono font-semibold", insufficient ? "text-red-600" : "text-emerald-700")}>
                        {insufficient ? `Short by ${fmtGhs(sell - cash)}` : fmtGhs(cash - sell)}
                      </span>
                    </div>
                  </div>

                  {insufficient ? (
                    <Button as={Link} to="/app/wallet" className="w-full" size="lg" icon={Wallet}>
                      Top up GHS wallet ({fmtGhs(sell - cash)} needed)
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      loading={submitting}
                      disabled={!svc || (touched && !valid)}
                      icon={TrendingUp}
                    >
                      {submitting ? "Placing order…" : `Place SMM order · ${fmtGhs(sell)}`}
                    </Button>
                  )}

                  <p className="text-center text-[11px] text-navy-400">
                    Billed from your GHS wallet. Partial or canceled orders refund automatically.
                  </p>
                </form>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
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
  useResellerSettings();
  const refills = useHistory("refills");
  const orders = useHistory("smm");
  const [services, setServices] = useState(null);
  const [tab, setTab] = useState("eligible");
  const [busy, setBusy] = useState(false);
  const [reqOrderId, setReqOrderId] = useState(null);
  const [errors, setErrors] = useState({});
  const [lastSync, setLastSync] = useState(null);

  useEffect(() => {
    let alive = true;
    smm.services().then((res) => {
      if (!alive) return;
      setServices(Array.isArray(res) ? res : []);
    });
    return () => { alive = false; };
  }, []);

  const refillServices = useMemo(() => {
    if (!services) return [];
    return services
      .filter((s) => Boolean(s.refill) && !isSlowCategory(s.category))
      .map((s) => ({
        ...s,
        id: s.service,
        cleanName: decodeHtml(s.name),
        cleanCategory: decodeHtml(s.category),
        sell1k: sellPrice(s.rate, s.category),
      }));
  }, [services]);

  const refillSvcMap = useMemo(
    () => Object.fromEntries(refillServices.map((s) => [String(s.service), s])),
    [refillServices]
  );

  const orderMap = useMemo(() => Object.fromEntries(orders.map((o) => [o.order, o])), [orders]);

  // Orders placed on live services that support refill (`refill: true`) and are Completed / Partial
  const eligibleOrders = useMemo(() => {
    return orders
      .filter((o) => Boolean(refillSvcMap[String(o.service)]) && (o.status === "Completed" || o.status === "Partial"))
      .map((o) => ({
        ...o,
        id: o.order,
        svc: refillSvcMap[String(o.service)],
      }));
  }, [orders, refillSvcMap]);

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

  async function requestRefill(orderId) {
    setReqOrderId(orderId);
    const res = await smm.refill(orderId);
    setReqOrderId(null);
    if (res?.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Refill #${res.refill || ""} requested for order #${orderId}`);
    setTab("requests");
  }

  const eligibleCols = [
    { key: "order", header: "Order", render: (r) => <span className="font-mono font-semibold text-navy-900">#{r.order}</span> },
    {
      key: "name", header: "Refillable service",
      render: (r) => (
        <div className="max-w-[300px]">
          <p className="truncate font-medium text-navy-900">{decodeHtml(r.name)}</p>
          <p className="truncate text-xs text-navy-500">{r.link}</p>
        </div>
      ),
    },
    { key: "quantity", header: "Qty", align: "right", render: (r) => <span className="font-mono text-xs">{fmtInt(r.quantity)}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "created_at", header: "Ordered", render: (r) => <span className="text-xs text-navy-500">{relTime(r.created_at)}</span> },
    {
      key: "_act", header: "", sortable: false, align: "right",
      render: (r) => (
        <Button size="sm" icon={RotateCcw} loading={reqOrderId === r.order} onClick={() => requestRefill(r.order)}>
          Request refill
        </Button>
      ),
    },
  ];

  const requestCols = [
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

  const catalogCols = [
    { key: "service", header: "ID", render: (r) => <span className="font-mono text-xs text-navy-600">#{r.service}</span> },
    {
      key: "cleanName", header: "Refill-protected service",
      render: (r) => (
        <div className="max-w-[360px]">
          <p className="truncate font-medium text-navy-900" title={r.cleanName}>{r.cleanName}</p>
          <p className="truncate text-xs text-navy-500">{r.cleanCategory}</p>
        </div>
      ),
    },
    { key: "sell1k", header: "Price / 1k", align: "right", render: (r) => <span className="font-mono text-xs font-semibold text-brand-700">{fmtGhs(r.sell1k)}</span> },
    { key: "min", header: "Min / Max", sortable: false, render: (r) => <span className="font-mono text-xs text-navy-600">{fmtInt(r.min)} – {fmtInt(r.max)}</span> },
    {
      key: "cancel", header: "Protection", sortable: false,
      render: (r) => (
        <div className="flex gap-1">
          <Badge tone="green">Refill</Badge>
          {r.cancel && <Badge tone="blue">Cancel</Badge>}
        </div>
      ),
    },
    {
      key: "_go", header: "", sortable: false, align: "right",
      render: () => <Button as={Link} to="/app/growth" size="sm" variant="outline">Order</Button>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Refill Center"
        subtitle="Live API-checked refill-eligible orders, active refill tracking, and all refill-guaranteed services."
        actions={
          <>
            {lastSync && <span className="text-xs text-navy-500">Synced {relTime(lastSync)}</span>}
            {tab === "requests" && (
              <Button variant="outline" icon={RefreshCw} loading={busy} disabled={!rows.length} onClick={refresh}>
                Refresh status
              </Button>
            )}
            <Button as={Link} to="/app/growth" icon={TrendingUp}>New order</Button>
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium text-navy-500">Orders ready for refill</p>
          <p className="mt-1 font-display text-2xl font-bold text-navy-900">{services === null ? "…" : fmtInt(eligibleOrders.length)}</p>
          <p className="mt-0.5 text-[11px] text-navy-500">Matched against live API refill flag</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-navy-500">Refill requests submitted</p>
          <p className="mt-1 font-display text-2xl font-bold text-navy-900">{fmtInt(rows.length)}</p>
          <p className="mt-0.5 text-[11px] text-navy-500">Tracked via live refill_status</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-navy-500">Live refill-protected services</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700">{services === null ? "…" : fmtInt(refillServices.length)}</p>
          <p className="mt-0.5 text-[11px] text-navy-500">Verified active from smmlockedin.com</p>
        </Card>
      </div>

      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "eligible", label: "Eligible orders", count: eligibleOrders.length },
          { id: "requests", label: "Refill requests", count: rows.length },
          { id: "catalog", label: "Refill-guaranteed services", count: refillServices.length },
        ]}
      />

      {tab === "eligible" && (
        <DataTable
          loading={services === null}
          columns={eligibleCols}
          rows={eligibleOrders}
          pageSize={10}
          searchKeys={["order", "name", "link", "status"]}
          emptyIcon={RotateCcw}
          emptyTitle="No orders currently eligible for refill"
          emptyMessage="Completed or Partial orders placed on refill-protected services appear here automatically for 1-click refill."
        />
      )}

      {tab === "requests" && (
        <DataTable
          loading={services === null}
          columns={requestCols}
          rows={rows}
          pageSize={10}
          searchKeys={["refill", "order", "name", "status"]}
          emptyIcon={Repeat}
          emptyTitle="No refill requests yet"
          emptyMessage="Request a refill from the Eligible orders tab whenever a completed order drops."
        />
      )}

      {tab === "catalog" && (
        <DataTable
          loading={services === null}
          columns={catalogCols}
          rows={refillServices}
          pageSize={12}
          searchKeys={["service", "cleanName", "cleanCategory"]}
          emptyIcon={Sparkles}
          emptyTitle="No refill services loaded"
          emptyMessage="Unable to load live refill-protected services right now."
        />
      )}
    </>
  );
}
