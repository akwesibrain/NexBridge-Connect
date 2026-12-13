// Digital Store & Subscriptions (/app/store)
// Flagship Volta & Gold storefront powered live by smmlockedin.com/api/v2 Package & Subscription items.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag, Search, Sparkles, Star, Wallet, ArrowRight, RefreshCw, ShieldCheck,
  CheckCircle2, Monitor, Palette, Tv, Gift, TrendingUp, Cpu, SlidersHorizontal,
  Info, Zap, Lock, ExternalLink, Clock,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import EmptyState from "../../components/ui/EmptyState";
import { Field, Input, Select } from "../../components/ui/Field";
import ServiceLogo, { ServiceLogoBackdrop } from "../../components/ServiceLogo";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useWallet } from "../../lib/wallet.jsx";
import { smm, sellPrice, useResellerSettings, useHistory } from "../../services/provider";
import {
  isDigitalStoreItem, parseStoreProduct, loadFavorites, saveFavorites,
} from "../../lib/catalogHelpers";
import { fmtGhs, relTime } from "../../lib/format";
import { cn } from "../../lib/cn";

const GROUP_STYLE = {
  "Premium Apps & AI": { icon: Tv, accent: "#7c3aed", pill: "bg-violet-50/90 text-violet-700 border-violet-200/80", bar: "from-violet-600 to-indigo-600" },
  "Canva Pro": { icon: Palette, accent: "#00C4CC", pill: "bg-cyan-50/90 text-cyan-700 border-cyan-200/80", bar: "from-cyan-500 to-teal-600" },
  "RDP & Cloud": { icon: Monitor, accent: "#0284c7", pill: "bg-sky-50/90 text-sky-700 border-sky-200/80", bar: "from-sky-600 to-blue-700" },
  "TikTok Monetization": { icon: TrendingUp, accent: "#e11d48", pill: "bg-rose-50/90 text-rose-700 border-rose-200/80", bar: "from-rose-500 to-pink-600" },
  "YouTube & AdSense": { icon: Tv, accent: "#dc2626", pill: "bg-red-50/90 text-red-700 border-red-200/80", bar: "from-red-600 to-orange-600" },
  "Telegram Gifts": { icon: Gift, accent: "#229ED9", pill: "bg-blue-50/90 text-blue-700 border-blue-200/80", bar: "from-sky-500 to-blue-600" },
  "X Premium": { icon: Sparkles, accent: "#111418", pill: "bg-slate-100/90 text-slate-800 border-slate-200", bar: "from-slate-800 to-slate-950" },
  "Design & Logos": { icon: Palette, accent: "#d97706", pill: "bg-amber-50/90 text-amber-800 border-amber-200/80", bar: "from-amber-500 to-orange-500" },
  "WhatsApp": { icon: Zap, accent: "#25D366", pill: "bg-emerald-50/90 text-emerald-700 border-emerald-200/80", bar: "from-emerald-500 to-teal-600" },
  "Other Digital": { icon: Cpu, accent: "#0d6b5b", pill: "bg-brand-50/90 text-brand-700 border-brand-200/80", bar: "from-brand-600 to-emerald-600" },
};

const TRENDING_CHIPS = ["Canva Pro", "Prime Video", "AI", "RDP", "Monetized", "Gift", "Logo"];

function ProductEmblem({ item, size = "md" }) {
  if (item.brandKey) {
    return <ServiceLogo service={item.brandKey} name={item.title} size={size} />;
  }
  const style = GROUP_STYLE[item.storeGroup] || GROUP_STYLE["Other Digital"];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm",
        style.bar,
        size === "sm" ? "h-8 w-8" : "h-11 w-11"
      )}
    >
      <Icon size={size === "sm" ? 15 : 19} />
    </span>
  );
}

export default function DigitalStore() {
  const toast = useToast();
  const { user } = useAuth();
  const { cash } = useWallet();
  useResellerSettings();
  const smmHist = useHistory("smm");

  const [services, setServices] = useState(null);
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState("All");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState("recommended");
  const [priceBand, setPriceBand] = useState("all");
  const [favOnly, setFavOnly] = useState(false);
  const [favs, setFavs] = useState(() => loadFavorites(user?.id, "store"));

  // Detail / Checkout modal
  const [selectedItem, setSelectedItem] = useState(null);
  const [deliveryTarget, setDeliveryTarget] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);

  const load = async () => {
    setLoading(true);
    const res = await smm.services();
    setLoading(false);
    if (!Array.isArray(res)) {
      setServices([]);
      if (res?.error) toast.error(res.error);
      return;
    }
    const items = res
      .filter(isDigitalStoreItem)
      .map((s) => {
        const parsed = parseStoreProduct(s);
        return {
          ...s,
          ...parsed,
          sell: sellPrice(s.rate, s.category),
        };
      });
    setServices(items);
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFav = (e, id) => {
    e?.stopPropagation?.();
    const key = String(id);
    const next = favs.includes(key) ? favs.filter((x) => x !== key) : [...favs, key];
    setFavs(next);
    saveFavorites(user?.id, "store", next);
  };

  const groupMeta = useMemo(() => {
    if (!services) return [{ name: "All", count: 0 }];
    const counts = new Map();
    for (const s of services) counts.set(s.storeGroup, (counts.get(s.storeGroup) || 0) + 1);
    return [
      { name: "All", count: services.length },
      ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    ];
  }, [services]);

  // Curated top 3 featured spotlight picks (distinct categories, affordable + popular)
  const featuredPicks = useMemo(() => {
    if (!services || services.length === 0) return [];
    const seen = new Set();
    const picks = [];
    const preferredOrder = ["Premium Apps & AI", "Canva Pro", "RDP & Cloud", "TikTok Monetization", "YouTube & AdSense"];
    for (const g of preferredOrder) {
      const match = services
        .filter((s) => s.storeGroup === g)
        .sort((a, b) => a.sell - b.sell)[0];
      if (match && !seen.has(match.service)) {
        seen.add(match.service);
        picks.push(match);
      }
      if (picks.length === 3) break;
    }
    return picks;
  }, [services]);

  const filtered = useMemo(() => {
    if (!services) return [];
    const query = q.trim().toLowerCase();
    const list = services.filter((item) => {
      if (group !== "All" && item.storeGroup !== group) return false;
      if (favOnly && !favs.includes(String(item.service))) return false;
      if (priceBand === "under20" && item.sell >= 20) return false;
      if (priceBand === "20to100" && (item.sell < 20 || item.sell > 100)) return false;
      if (priceBand === "over100" && item.sell <= 100) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.rawName.toLowerCase().includes(query) ||
        item.cleanCategory.toLowerCase().includes(query) ||
        item.storeGroup.toLowerCase().includes(query) ||
        String(item.service).includes(query)
      );
    });

    const sorted = [...list];
    if (sortBy === "price_asc") sorted.sort((a, b) => a.sell - b.sell);
    else if (sortBy === "price_desc") sorted.sort((a, b) => b.sell - a.sell);
    else if (sortBy === "newest") sorted.sort((a, b) => Number(b.service) - Number(a.service));
    else {
      // Recommended: starred first, then Premium Apps / Canva Pro / RDP, then price
      sorted.sort((a, b) => {
        const fa = favs.includes(String(a.service)) ? 0 : 1;
        const fb = favs.includes(String(b.service)) ? 0 : 1;
        if (fa !== fb) return fa - fb;
        return a.sell - b.sell;
      });
    }
    return sorted;
  }, [services, group, q, sortBy, priceBand, favOnly, favs]);

  const recentDigitalOrders = useMemo(
    () => smmHist.filter((o) => o.type === "Package" || /premium|canva|rdp|monetiz|adsense|gift/i.test(o.category || "")).slice(0, 4),
    [smmHist]
  );

  const openCheckout = (item) => {
    setSelectedItem(item);
    setDeliveryTarget("");
  };

  const confirmPurchase = async () => {
    if (!selectedItem) return;
    const target = deliveryTarget.trim();
    if (!target) return toast.error(`Please enter ${selectedItem.deliveryLabel.toLowerCase()}`);
    if (cash < selectedItem.sell) {
      return toast.error(`This package costs ${fmtGhs(selectedItem.sell)} and your wallet has ${fmtGhs(cash)}. Top up first.`);
    }
    setSubmitting(true);
    const res = await smm.add({
      service: selectedItem.service,
      link: target,
      quantity: Number(selectedItem.min || 1),
    });
    setSubmitting(false);
    if (res?.error) return toast.error(res.error);
    setLastOrder({ id: res.order, title: selectedItem.title, sell: selectedItem.sell });
    toast.success(`Order #${res.order} placed! Track delivery in My Orders.`);
    setSelectedItem(null);
    setDeliveryTarget("");
  };

  const showSpotlight = !loading && !q && group === "All" && !favOnly && priceBand === "all" && featuredPicks.length > 0;

  return (
    <div className="space-y-6">
      {/* ── 1. VOLTA & GOLD STOREFRONT HERO ───────────────────────────────── */}
      <section className="on-night nb-night relative overflow-hidden rounded-3xl border border-white/10 px-6 py-7 text-white shadow-card sm:px-8 sm:py-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ background: "var(--nb-hero-signal, #e9a52c)" }}
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/85">
              <Sparkles size={13} style={{ color: "var(--nb-hero-signal, #e9a52c)" }} />
              <span>NexBridge Digital Store</span>
              <span className="text-white/35">·</span>
              <span className="font-mono text-[11px] text-emerald-300">
                {loading ? "Syncing…" : `${services?.length || 0} live packages`}
              </span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Premium apps, Canva Pro, AI &amp; creator packages.
            </h1>
            <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-white/65">
              Instant access to verified streaming screens, Canva Pro workspaces, cloud RDPs, and monetized social accounts — paid seamlessly from your GHS wallet.
            </p>

            {/* Hero Search Bar */}
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search Prime Video, Canva Pro, AI accounts, RDP, Monetized TikTok…"
                  className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.08] pl-10 pr-4 text-sm text-white placeholder:text-white/45 focus:border-white/35 focus:bg-white/[0.12] focus:outline-none"
                />
              </div>
              <Button
                variant="outline"
                icon={RefreshCw}
                loading={loading}
                onClick={load}
                className="h-11 border-white/20 bg-white/[0.06] text-white hover:bg-white/15"
              >
                Sync catalog
              </Button>
            </div>

            {/* Trending Quick Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-white/45">Trending:</span>
              {TRENDING_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQ(q.toLowerCase() === chip.toLowerCase() ? "" : chip)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                    q.toLowerCase() === chip.toLowerCase()
                      ? "border-gold-400 bg-gold-400 text-night"
                      : "border-white/15 bg-white/[0.05] text-white/75 hover:bg-white/15 hover:text-white"
                  )}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Right-side Wallet Card inside Hero */}
          <div className="flex shrink-0 flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-sm sm:min-w-[230px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-white/60">GHS Cash Wallet</span>
              <Wallet size={15} style={{ color: "var(--nb-hero-signal, #e9a52c)" }} />
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white tabular">{fmtGhs(cash)}</p>
            <div className="mt-3 flex items-center gap-2">
              <Button
                as={Link}
                to="/app/wallet"
                size="sm"
                className="flex-1 !text-night hover:brightness-110"
                style={{ backgroundColor: "var(--nb-hero-signal, #e9a52c)" }}
              >
                Top up GHS
              </Button>
              <Button
                as={Link}
                to="/app/growth/orders"
                size="sm"
                variant="outline"
                className="border-white/20 bg-white/[0.05] text-white hover:bg-white/15"
              >
                Orders
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Order Placed Confirmation Banner ──────────────────────────────── */}
      {lastOrder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            <span>
              Order <strong className="font-mono">#{lastOrder.id}</strong> confirmed for <strong>{lastOrder.title}</strong> ({fmtGhs(lastOrder.sell)}).
            </span>
          </div>
          <Button as={Link} to="/app/growth/orders" size="sm" variant="outline" iconRight={ArrowRight}>
            Track order status
          </Button>
        </div>
      )}

      {/* ── 2. FEATURED SPOTLIGHT SHELF ───────────────────────────────────── */}
      {showSpotlight && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-brand-600" />
              <h2 className="font-display text-base font-bold text-navy-900">Featured picks</h2>
              <Badge tone="green">Best value</Badge>
            </div>
            <span className="text-xs text-navy-500">Lowest-entry packages across top categories</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {featuredPicks.map((item, idx) => {
              const style = GROUP_STYLE[item.storeGroup] || GROUP_STYLE["Other Digital"];
              return (
                <div
                  key={item.service}
                  onClick={() => openCheckout(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && openCheckout(item)}
                  className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-pop"
                >
                  <div className={cn("absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r", style.bar)} />
                  <ServiceLogoBackdrop service={item.brandKey} name={item.title} fallbackIcon={style.icon} accentColor={style.accent} />
                  <div className="relative z-10">
                    <div className="flex items-start justify-between gap-3">
                      <ProductEmblem item={item} />
                      <div className="flex items-center gap-1.5">
                        <Badge tone={idx === 0 ? "amber" : "blue"}>{idx === 0 ? "Popular" : "Featured"}</Badge>
                        <button
                          type="button"
                          onClick={(e) => toggleFav(e, item.service)}
                          aria-label="Save package"
                          className={cn("rounded-lg p-1.5 transition", favs.includes(String(item.service)) ? "text-amber-500" : "text-navy-300 hover:text-navy-600")}
                        >
                          <Star size={15} className={favs.includes(String(item.service)) ? "fill-amber-400" : ""} />
                        </button>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-brand-700">{item.storeGroup}</p>
                    <h3 className="mt-1 line-clamp-2 text-[15px] font-bold leading-snug text-navy-900 group-hover:text-brand-700">
                      {item.title}
                    </h3>
                    {item.specs.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {item.specs.slice(0, 2).map((sp) => (
                          <span key={sp} className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-navy-600">
                            {sp}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="relative z-10 mt-4 flex items-center justify-between border-t border-line-soft pt-3">
                    <div>
                      <span className="font-mono text-lg font-bold text-navy-900">{fmtGhs(item.sell)}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 transition group-hover:translate-x-0.5">
                      Order now <ArrowRight size={14} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 3. CATEGORY PILLS + SORT & PRICE CONTROLS ─────────────────────── */}
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-1.5">
            {groupMeta.map(({ name, count }) => {
              const active = group === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setGroup(name)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand-600 bg-brand-600 text-white shadow-xs"
                      : "border-line bg-surface text-navy-700 hover:border-brand-300 hover:bg-surface-muted"
                  )}
                >
                  <span>{name}</span>
                  <span className={cn("rounded-full px-1.5 py-0.5 font-mono text-[10px]", active ? "bg-white/20 text-white" : "bg-surface-muted text-navy-500")}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line-soft pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-navy-500">
              <SlidersHorizontal size={13} /> Filter:
            </span>
            {[
              { id: "all", label: "Any price" },
              { id: "under20", label: "Under GH₵20" },
              { id: "20to100", label: "GH₵20 – 100" },
              { id: "over100", label: "GH₵100+" },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setPriceBand(b.id)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                  priceBand === b.id
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-line bg-surface text-navy-600 hover:bg-surface-muted"
                )}
              >
                {b.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFavOnly((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                favOnly
                  ? "border-amber-400 bg-amber-50 text-amber-800"
                  : "border-line bg-surface text-navy-600 hover:bg-surface-muted"
              )}
            >
              <Star size={12} className={favOnly ? "fill-amber-400 text-amber-500" : ""} />
              Saved ({favs.length})
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs text-navy-500">
              {loading ? "Loading…" : `${filtered.length} result${filtered.length === 1 ? "" : "s"}`}
            </span>
            <Select
              className="h-8 w-44 text-xs"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort packages"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest added</option>
            </Select>
          </div>
        </div>
      </div>

      {/* ── 4. REDESIGNED STOREFRONT PRODUCT GRID ─────────────────────────── */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Card key={n}><CardBody className="h-52 animate-pulse bg-surface-muted/40" /></Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={ShoppingBag}
              title="No matching digital packages"
              message="Try clearing your search, price band, or category filters."
              action={
                <Button variant="outline" onClick={() => { setQ(""); setGroup("All"); setPriceBand("all"); setFavOnly(false); }}>
                  Reset all filters
                </Button>
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const starred = favs.includes(String(item.service));
            const style = GROUP_STYLE[item.storeGroup] || GROUP_STYLE["Other Digital"];
            const canAfford = cash >= item.sell;
            return (
              <Card
                key={item.service}
                className="group relative flex flex-col justify-between overflow-hidden transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-pop"
              >
                <ServiceLogoBackdrop service={item.brandKey} name={item.title} fallbackIcon={style.icon} accentColor={style.accent} />
                <CardBody className="relative z-10 flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    {/* Card top row: brand emblem + group pill + star */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <ProductEmblem item={item} size="sm" />
                        <div className="min-w-0">
                          <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-semibold", style.pill)}>
                            {item.storeGroup}
                          </span>
                          <p className="mt-0.5 font-mono text-[10.5px] text-navy-400">ID #{item.service}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => toggleFav(e, item.service)}
                        aria-label="Save package"
                        className={cn("rounded-lg p-1.5 transition", starred ? "text-amber-500" : "text-navy-300 hover:bg-surface-muted hover:text-navy-600")}
                      >
                        <Star size={15} className={starred ? "fill-amber-400" : ""} />
                      </button>
                    </div>

                    {/* Clean Headline */}
                    <h3 className="mt-3.5 line-clamp-2 text-[14.5px] font-bold leading-snug text-navy-900">
                      {item.title}
                    </h3>

                    {/* Extracted feature badges */}
                    {item.specs.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {item.specs.map((sp) => (
                          <span key={sp} className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-navy-600">
                            {sp}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 truncate text-xs text-navy-500">{item.cleanCategory}</p>
                    )}

                    {/* Delivery requirement hint */}
                    <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-navy-500">
                      <Info size={12} className="shrink-0 text-navy-400" />
                      <span className="truncate">
                        {item.deliveryType === "whatsapp"
                          ? "Delivered via WhatsApp"
                          : item.deliveryType === "email"
                          ? "Delivered via Email invite"
                          : "Delivered to your profile / link"}
                      </span>
                    </p>
                  </div>

                  {/* Price & Action Footer */}
                  <div className="flex items-end justify-between gap-3 border-t border-line-soft pt-3.5">
                    <div>
                      <p className="font-mono text-lg font-bold tracking-tight text-navy-900">{fmtGhs(item.sell)}</p>
                      <p className={cn("text-[10.5px] font-medium", canAfford ? "text-emerald-700" : "text-navy-400")}>
                        {canAfford ? "Ready in wallet" : "Top up to buy"}
                      </p>
                    </div>
                    <Button size="sm" icon={ShoppingBag} onClick={() => openCheckout(item)}>
                      Order now
                    </Button>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── 5. RECENT DIGITAL ORDERS STRIP ────────────────────────────────── */}
      {recentDigitalOrders.length > 0 && (
        <Card>
          <CardHeader
            title="Your recent digital orders"
            subtitle="Live status for your purchased subscriptions and packages"
            action={<Button as={Link} to="/app/growth/orders" size="sm" variant="ghost" iconRight={ArrowRight}>All orders</Button>}
          />
          <div className="divide-y divide-line-soft">
            {recentDigitalOrders.map((o) => (
              <div key={o.order} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-navy-500">#{o.order}</span>
                    <p className="truncate font-semibold text-navy-900">{o.name}</p>
                  </div>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-navy-500">
                    <Clock size={12} /> {relTime(o.created_at)} · <span className="font-mono">{o.link}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-navy-900">{fmtGhs(o.sell)}</span>
                  <Badge status={o.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ── 6. UPGRADED CHECKOUT & PACKAGE DETAILS MODAL ──────────────────── */}
      <Modal
        open={Boolean(selectedItem)}
        onClose={() => !submitting && setSelectedItem(null)}
        title="Checkout · Digital Package"
        subtitle={selectedItem ? `${selectedItem.storeGroup} · Service #${selectedItem.service}` : ""}
        footer={
          selectedItem && cash < selectedItem.sell ? (
            <>
              <Button variant="outline" onClick={() => setSelectedItem(null)}>Cancel</Button>
              <Button as={Link} to="/app/wallet" icon={Wallet}>Top up wallet ({fmtGhs(selectedItem.sell - cash)} needed)</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setSelectedItem(null)} disabled={submitting}>Cancel</Button>
              <Button icon={Lock} loading={submitting} onClick={confirmPurchase}>
                Confirm &amp; Pay {selectedItem ? fmtGhs(selectedItem.sell) : ""}
              </Button>
            </>
          )
        }
      >
        {selectedItem && (
          <div className="space-y-4">
            {/* Full Product Summary */}
            <div className="rounded-2xl border border-line bg-surface-muted/60 p-4">
              <div className="flex items-start gap-3">
                <ProductEmblem item={selectedItem} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy-900">{selectedItem.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-navy-600">{selectedItem.rawName}</p>
                </div>
              </div>
              {selectedItem.specs.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line-soft pt-2.5">
                  {selectedItem.specs.map((sp) => (
                    <Badge key={sp} tone="navy">{sp}</Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Adaptive Delivery Input */}
            <Field
              label={selectedItem.deliveryLabel}
              required
              hint={selectedItem.instructions || "Double-check your contact or URL so delivery reaches you without delay."}
            >
              <Input
                value={deliveryTarget}
                onChange={(e) => setDeliveryTarget(e.target.value)}
                placeholder={selectedItem.deliveryPlaceholder}
                autoFocus
              />
            </Field>

            {/* Live Wallet Balance Breakdown */}
            <div className="space-y-1.5 rounded-xl border border-line bg-surface p-3.5 text-xs">
              <div className="flex justify-between text-navy-600">
                <span>Current GHS wallet</span>
                <span className="font-mono font-semibold text-navy-900">{fmtGhs(cash)}</span>
              </div>
              <div className="flex justify-between text-navy-600">
                <span>Package total</span>
                <span className="font-mono font-semibold text-navy-900">− {fmtGhs(selectedItem.sell)}</span>
              </div>
              <div className="flex justify-between border-t border-line-soft pt-2 font-semibold">
                <span className="text-navy-800">Remaining balance</span>
                <span className={cn("font-mono", cash >= selectedItem.sell ? "text-emerald-700" : "text-red-600")}>
                  {cash >= selectedItem.sell ? fmtGhs(cash - selectedItem.sell) : `Short by ${fmtGhs(selectedItem.sell - cash)}`}
                </span>
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-[11.5px] text-navy-500">
              <ShieldCheck size={13} className="shrink-0 text-brand-600" />
              Protected by automatic order tracking. If an order is canceled upstream, your GHS wallet is refunded automatically.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
