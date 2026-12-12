import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Send, ShieldCheck, Code2, BarChart3, Users2, Check, Globe2,
  Building2, Hospital, GraduationCap, Landmark, ShoppingBag, CircleDollarSign,
  Layers, CalendarClock, Webhook, MessageSquare, TrendingUp, Smartphone, Mail, Zap,
  ChevronDown, Menu, X,
} from "lucide-react";
import { Logo } from "../../brand/Logo";
import BootSplash, { useEntrySplash } from "../../components/BootSplash";
import DeltaFlow from "../../components/DeltaFlow";
import Button from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import { PACKAGES } from "../../data/mock";
import { fmtGhs, fmtInt } from "../../lib/format";

const NAV_PRODUCTS = [
  { icon: TrendingUp, title: "Social Growth (SMM)", desc: "Followers, likes, views & custom comments in GHS", to: "/register" },
  { icon: Smartphone, title: "Foreign SMS Numbers", desc: "One-time OTP numbers with auto-retry & refunds", to: "/register" },
  { icon: Mail, title: "Disposable Email Codes", desc: "Temporary verification inboxes on clean domains", to: "/register" },
  { icon: Code2, title: "Reseller API v2", desc: "Standard POST JSON API for scripts & panels", to: "#developers" },
];

function TopBar() {
  const [scrolled, setScrolled] = useState(false);
  const [prodOpen, setProdOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b transition-all duration-200",
        scrolled
          ? "border-[#e7ddd1] bg-white/95 shadow-[0_4px_20px_rgba(36,31,38,0.06)] backdrop-blur-md"
          : "border-[#efe7dd] bg-white/80 backdrop-blur"
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" aria-label="Nexbridge Connect home"><Logo /></Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 text-sm font-medium text-navy-700 md:flex">
          <div
            className="relative"
            onMouseEnter={() => setProdOpen(true)}
            onMouseLeave={() => setProdOpen(false)}
          >
            <button
              type="button"
              onClick={() => setProdOpen((o) => !o)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3.5 py-2 transition",
                prodOpen ? "bg-brand-50 text-brand-700" : "hover:bg-surface-muted hover:text-navy-900"
              )}
            >
              Products
              <ChevronDown size={14} className={cn("transition-transform duration-200", prodOpen && "rotate-180")} />
            </button>
            {prodOpen && (
              <div className="absolute left-0 top-full w-[420px] pt-2">
                <div className="grid grid-cols-1 gap-1 rounded-2xl border border-[#e7ddd1] bg-white p-2 shadow-pop">
                  {NAV_PRODUCTS.map((p) => {
                    const isAnchor = p.to.startsWith("#");
                    const Inner = (
                      <>
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white">
                          <p.icon size={17} strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-navy-900">{p.title}</span>
                          <span className="block text-xs text-navy-500">{p.desc}</span>
                        </span>
                      </>
                    );
                    const cls = "group flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-surface-muted";
                    return isAnchor ? (
                      <a key={p.title} href={p.to} onClick={() => setProdOpen(false)} className={cls}>{Inner}</a>
                    ) : (
                      <Link key={p.title} to={p.to} onClick={() => setProdOpen(false)} className={cls}>{Inner}</Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <a href="#developers" className="rounded-full px-3.5 py-2 transition hover:bg-surface-muted hover:text-navy-900">Developers</a>
          <Link to="/pricing" className="rounded-full px-3.5 py-2 transition hover:bg-surface-muted hover:text-navy-900">Pricing</Link>
          <a href="#industries" className="rounded-full px-3.5 py-2 transition hover:bg-surface-muted hover:text-navy-900">Industries</a>
        </nav>

        <div className="flex items-center gap-2">
          <Button as={Link} to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">Sign in</Button>
          <Button as={Link} to="/register" size="sm" icon={ArrowRight} className="whitespace-nowrap">
            <span className="sm:hidden">Sign up</span><span className="hidden sm:inline">Get started</span>
          </Button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="grid h-9 w-9 place-items-center rounded-xl border border-[#efe7dd] text-navy-700 hover:bg-surface-muted md:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {mobileOpen && (
        <div className="border-t border-[#efe7dd] bg-white px-5 py-4 shadow-pop md:hidden">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-navy-400">Products</p>
          <div className="grid gap-1">
            {NAV_PRODUCTS.map((p) => {
              const isAnchor = p.to.startsWith("#");
              const cls = "flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium text-navy-800 hover:bg-surface-muted";
              const Inner = (
                <>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                    <p.icon size={15} />
                  </span>
                  <span>{p.title}</span>
                </>
              );
              return isAnchor ? (
                <a key={p.title} href={p.to} onClick={() => setMobileOpen(false)} className={cls}>{Inner}</a>
              ) : (
                <Link key={p.title} to={p.to} onClick={() => setMobileOpen(false)} className={cls}>{Inner}</Link>
              );
            })}
          </div>
          <div className="mt-3 flex flex-col gap-1 border-t border-[#f3ece3] pt-3 text-sm font-medium text-navy-700">
            <Link to="/pricing" onClick={() => setMobileOpen(false)} className="rounded-lg px-2.5 py-2 hover:bg-surface-muted">Pricing</Link>
            <a href="#industries" onClick={() => setMobileOpen(false)} className="rounded-lg px-2.5 py-2 hover:bg-surface-muted">Industries</a>
            <Link to="/login" onClick={() => setMobileOpen(false)} className="rounded-lg px-2.5 py-2 text-brand-700 hover:bg-brand-50">Sign in</Link>
          </div>
        </div>
      )}
    </header>
  );
}

function BrowserFrame({ url = "app.nexbridge.tech", className, children }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-[#e7ddd1] bg-white shadow-pop", className)}>
      <div className="flex items-center gap-2 border-b border-[#f0e8dd] bg-surface-muted px-3.5 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#e4b7a6]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#ecd39b]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#bcd9ba]" />
        <div className="ml-2 flex-1 truncate rounded-md bg-white px-3 py-1 text-[11px] text-navy-500 ring-1 ring-[#efe7dd]">{url}</div>
      </div>
      {children}
    </div>
  );
}

const HERO_TABS = [
  {
    id: "sms",
    label: "SMS Numbers",
    icon: Smartphone,
    url: "app.nexbridge.tech/app/verify/sms",
    headline: "Instant foreign OTP numbers",
    sub: "Auto-retry across top countries · automatic refund if no code arrives",
    rows: [
      { left: "Telegram · United States (+1)", mid: "Code: 48213", badge: "Received", tone: "green" },
      { left: "WhatsApp · United Kingdom (+44)", mid: "Waiting · 04:12", badge: "Live", tone: "amber" },
      { left: "Discord · Germany (+49)", mid: "Code: 903811", badge: "Received", tone: "green" },
    ],
  },
  {
    id: "smm",
    label: "SMM Growth",
    icon: TrendingUp,
    url: "app.nexbridge.tech/app/growth",
    headline: "Automated social growth orders",
    sub: "Instagram, TikTok, YouTube, X & Telegram · refill & drip-feed ready",
    rows: [
      { left: "Instagram Followers · Qty 2,500", mid: "GHS 39.06", badge: "Completed", tone: "green" },
      { left: "TikTok Views · Qty 10,000", mid: "GHS 12.50", badge: "In progress", tone: "amber" },
      { left: "YouTube Subscribers · Qty 500", mid: "GHS 62.50", badge: "Refillable", tone: "green" },
    ],
  },
  {
    id: "email",
    label: "Email Codes",
    icon: Mail,
    url: "app.nexbridge.tech/app/verify/email",
    headline: "Disposable verification inboxes",
    sub: "Clean domains for one-time signup codes · refunded if nothing arrives",
    rows: [
      { left: "discord.com · gmx.com", mid: "Code: 771234", badge: "Received", tone: "green" },
      { left: "instagram.com · mail.com", mid: "Waiting · 09:40", badge: "Live", tone: "amber" },
      { left: "x.com · outlook.com", mid: "Code: 552901", badge: "Received", tone: "green" },
    ],
  },
];

// Interactive hero showcase of the live platform modules.
function HeroProduct() {
  const [active, setActive] = useState("sms");
  const tab = HERO_TABS.find((t) => t.id === active) || HERO_TABS[0];

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {HERO_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActive(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
              active === t.id
                ? "bg-brand-600 text-white shadow-sm"
                : "border border-[#e7ddd1] bg-white text-navy-700 hover:border-brand-300"
            )}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>
      <BrowserFrame url={tab.url}>
        <div className="relative overflow-hidden" style={{ background: "linear-gradient(104deg,#ffe4d0,#ffd8c4 55%,#ffe0e6)" }}>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[58%]"><DeltaFlow className="h-full w-full" labels={false} /></div>
          <div className="relative z-10 p-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#7a4726]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live in GHS
            </span>
            <p className="mt-2 font-display text-lg font-bold leading-tight text-[#3a2318]">{tab.headline}</p>
            <p className="mt-1 max-w-sm text-xs text-[#7a4726]">{tab.sub}</p>
          </div>
        </div>
        <div className="divide-y divide-[#f3ece3]">
          {tab.rows.map((r) => (
            <div key={r.left} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-navy-900">{r.left}</p>
                <p className="font-mono text-[11px] text-navy-500">{r.mid}</p>
              </div>
              <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", r.tone === "green" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
                {r.badge}
              </span>
            </div>
          ))}
        </div>
      </BrowserFrame>
    </div>
  );
}

// A small, real compose panel used in the first feature row.
function ComposePanel() {
  return (
    <BrowserFrame url="app.nexbridge.tech/quick-sms" className="max-w-md">
      <div className="space-y-3 p-5">
        <div>
          <p className="mb-1 text-[11px] font-medium text-navy-700">Sender ID</p>
          <div className="flex items-center justify-between rounded-lg border border-[#e7ddd1] px-3 py-2 text-sm text-navy-900">HORIZON <span className="text-navy-400">▾</span></div>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-medium text-navy-700">Message</p>
          <div className="rounded-lg border border-[#e7ddd1] p-3 text-sm text-navy-800">Your order #HR-4471 has shipped and arrives in 2-3 days.</div>
          <p className="mt-1 text-[11px] text-navy-500">58 chars · 1 segment · GSM-7</p>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-navy-500">18,420 recipients</span>
          <span className="inline-flex items-center gap-1.5 rounded-[11px] bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"><Send size={13} /> Send</span>
        </div>
      </div>
    </BrowserFrame>
  );
}

// A small delivery-report panel for the second feature row.
function DeliveryPanel() {
  const rows = [["HRZ-OTP", 98], ["HORIZON", 95], ["HRZ-PROMO", 88]];
  return (
    <BrowserFrame url="app.nexbridge.tech/reports" className="max-w-md">
      <div className="p-5">
        <div className="flex items-end justify-between">
          <div><p className="font-mono text-2xl font-semibold text-navy-900">94.2%</p><p className="text-[11px] text-navy-500">average delivery · last 30 days</p></div>
          <div className="text-right"><p className="font-mono text-sm font-semibold text-emerald-700">1.21M</p><p className="text-[11px] text-navy-500">delivered</p></div>
        </div>
        <div className="mt-4 space-y-2.5">
          {rows.map(([name, pct]) => (
            <div key={name} className="flex items-center gap-3">
              <span className="w-24 shrink-0 font-mono text-[11px] text-navy-700">{name}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
              <span className="w-8 text-right font-mono text-[11px] text-navy-800">{pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

const SECONDARY = [
  { icon: ShieldCheck, title: "Sender ID management", text: "Register branded sender IDs with clear approval status." },
  { icon: CalendarClock, title: "Scheduled campaigns", text: "Queue sends for the right hour and let them run." },
  { icon: Users2, title: "Contacts & groups", text: "Import from CSV or Excel and target audiences." },
  { icon: Webhook, title: "Delivery webhooks", text: "Get real-time callbacks for every message event." },
];

const INDUSTRIES = [
  { icon: Building2, t: "Businesses" }, { icon: CircleDollarSign, t: "Financial institutions" },
  { icon: GraduationCap, t: "Schools & universities" }, { icon: Hospital, t: "Healthcare" },
  { icon: ShoppingBag, t: "Retail" }, { icon: Landmark, t: "Government" },
];

const METRICS = [
  ["4-in-1", "unified platform", "SMM, SMS numbers, Email codes & Bulk SMS"],
  ["GHS", "native billing", "One cash wallet with automatic refunds"],
  ["Auto-retry", "smart SMS routing", "Up to 3 countries, never over 1.5× price"],
  ["API v2", "reseller-ready", "Drop-in POST JSON endpoint with live keys"],
];

function FeatureRow({ eyebrow, title, text, points, visual, reverse }) {
  return (
    <div className={cn("grid items-center gap-10 lg:grid-cols-2", reverse && "lg:[&>*:first-child]:order-2")}>
      <div>
        <span className="text-sm font-semibold text-brand-700">{eyebrow}</span>
        <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-[28px]">{title}</h3>
        <p className="mt-3 max-w-md text-navy-600">{text}</p>
        <ul className="mt-5 space-y-2.5">
          {points.map((p) => <li key={p} className="flex items-start gap-2 text-sm text-navy-800"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" /> {p}</li>)}
        </ul>
      </div>
      <div className="flex justify-center">{visual}</div>
    </div>
  );
}

function Footer() {
  const cols = [
    { h: "Product", l: [["Quick SMS", "/register"], ["Bulk campaigns", "/register"], ["Sender IDs", "/register"], ["Pricing", "/pricing"]] },
    { h: "Developers", l: [["API overview", "/login"], ["Documentation", "/login"], ["API keys", "/login"], ["Webhooks", "/login"]] },
    { h: "Company", l: [["Pricing", "/pricing"], ["Sign in", "/login"], ["Get started", "/register"], ["Support", "mailto:support@nexbridge.tech"]] },
  ];
  return (
    <footer className="border-t border-[#efe7dd] bg-navy-900 text-navy-200">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo markClass="text-brand-500" invert />
          <p className="mt-4 max-w-xs text-sm text-navy-300">Enterprise messaging that reaches customers across MTN, Telecel and AirtelTigo in Ghana.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <p className="text-sm font-semibold text-white">{c.h}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {c.l.map(([label, to]) => (
                <li key={label}>
                  {to.startsWith("mailto") ? <a href={to} className="text-navy-300 hover:text-white">{label}</a>
                    : <Link to={to} className="text-navy-300 hover:text-white">{label}</Link>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-navy-300 sm:flex-row sm:items-center sm:justify-between">
          <p>Copyright &copy; 2026 Nexbridge Technology. Nexbridge Connect. All rights reserved.</p>
          <p>Connect. Communicate. Deliver.</p>
        </div>
      </div>
    </footer>
  );
}

export function Landing() {
  if (useEntrySplash()) return <BootSplash />;
  return (
    <div className="min-h-screen bg-white">
      <TopBar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[#efe7dd] bg-gradient-to-b from-[#fff8f1] to-white">
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-200/80">
              <Zap size={13} strokeWidth={2} /> Live in Ghana · Priced in GHS
            </span>
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight text-navy-900 sm:text-[52px]">
              Growth, verifications, and messaging — all in one hub.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-navy-600">
              Order social media growth, rent foreign SMS verification numbers, grab disposable email codes, and send bulk SMS from one GHS wallet or via our v2 Reseller API.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button as={Link} to="/register" size="lg" icon={ArrowRight}>Create free account</Button>
              <Button as={Link} to="/login" size="lg" variant="outline">Sign in</Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm text-navy-700">
              {["Instant Google sign-in", "Auto-refund on failed OTPs", "Reseller API v2 included"].map((x) => (
                <span key={x} className="inline-flex items-center gap-2"><Check size={16} className="text-emerald-600" /> {x}</span>
              ))}
            </div>
          </div>
          <HeroProduct />
        </div>
      </section>

      {/* Metrics */}
      <section className="border-b border-[#efe7dd] bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden bg-[#efe7dd] lg:grid-cols-4">
          {METRICS.map(([big, label, sub]) => (
            <div key={label} className="bg-white px-5 py-7 text-center">
              <p className="font-display text-3xl font-bold text-navy-900">{big}</p>
              <p className="mt-1 text-sm font-semibold text-navy-800">{label}</p>
              <p className="mt-0.5 text-xs text-navy-500">{sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Product feature rows */}
      <section id="product" className="mx-auto max-w-6xl space-y-24 px-5 py-24">
        <FeatureRow
          eyebrow="Messaging"
          title="Send to one person or millions"
          text="Compose a quick message or build a personalized campaign to your contact groups. See the character count, segments and credit cost before you send."
          points={["Quick SMS and bulk campaigns", "Personalization variables and templates", "Correct GSM-7 and Unicode segment counting"]}
          visual={<ComposePanel />}
        />
        <FeatureRow
          reverse
          eyebrow="Analytics"
          title="Know exactly what landed"
          text="Track delivery rates by sender ID and campaign in real time. Export reports or have them emailed to your team."
          points={["Delivery, failed and in-transit breakdowns", "Per-campaign and per-sender performance", "CSV and emailed reports"]}
          visual={<DeliveryPanel />}
        />
      </section>

      {/* Secondary features */}
      <section className="border-y border-[#efe7dd] bg-surface-muted">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-navy-900">Everything the team needs</h2>
            <p className="mt-3 text-navy-600">One workspace for sending, contacts, sender IDs and reporting.</p>
          </div>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {SECONDARY.map((f) => (
              <div key={f.title} className="flex gap-3.5 border-t border-[#e7ddd1] pt-5">
                <f.icon size={20} strokeWidth={1.8} className="mt-0.5 shrink-0 text-brand-700" />
                <div>
                  <h3 className="text-sm font-semibold text-navy-900">{f.title}</h3>
                  <p className="mt-0.5 text-sm text-navy-600">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Developers */}
      <section id="developers" className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
        <div>
          <span className="text-sm font-semibold text-brand-700">Developer center</span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-navy-900">Ship messaging in minutes</h2>
          <p className="mt-3 text-navy-600">Authenticate with an API key and send your first message in a single request. Manage keys, inspect logs and configure webhooks from the dashboard.</p>
          <ul className="mt-6 space-y-3">
            {["REST API with predictable responses", "API keys with scoped access", "Delivery webhooks and request logs", "Examples in cURL, JavaScript, PHP and Python"].map((x) => (
              <li key={x} className="flex items-center gap-2 text-sm text-navy-800"><Check size={16} className="text-emerald-600" /> {x}</li>
            ))}
          </ul>
          <Button as={Link} to="/register" className="mt-7" icon={Code2}>Explore the API</Button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-navy-800 bg-navy-950 shadow-pop">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
            <span className="h-3 w-3 rounded-full bg-red-400" /><span className="h-3 w-3 rounded-full bg-amber-400" /><span className="h-3 w-3 rounded-full bg-emerald-400" />
            <span className="ml-2 font-mono text-xs text-navy-300">reseller-v2.sh</span>
          </div>
          <pre className="nb-scroll overflow-x-auto whitespace-pre-wrap break-words p-5 font-mono text-[11.5px] leading-relaxed text-navy-100 sm:text-[12.5px]">
            {`curl -X POST https://cfbidzevcwnybluvxjfi.supabase.co/functions/v1/reseller-v2 \\
  -d "key=nxb_live_YOUR_API_KEY" \\
  -d "action=sms_buy" \\
  -d "service=tg" \\
  -d "country=US" \\
  -d "auto_retry=1"`}
          </pre>
        </div>
      </section>

      {/* Industries */}
      <section id="industries" className="border-y border-[#efe7dd] bg-surface-muted">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-center font-display text-2xl font-bold text-navy-900">Built for how Ghana communicates</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-navy-600">Retail, finance, healthcare, education and government teams send with Nexbridge Connect.</p>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {INDUSTRIES.map((i) => (
              <div key={i.t} className="flex flex-col items-center gap-3 rounded-xl border border-[#efe7dd] bg-white p-5 text-center">
                <i.icon size={24} strokeWidth={1.8} className="text-brand-700" />
                <span className="text-sm font-medium text-navy-800">{i.t}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-8 py-16 text-center text-white">
          <div className="relative">
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Start sending today</h2>
            <p className="mx-auto mt-3 max-w-xl text-navy-200">Create an account and send your first message in minutes. Credits start at {fmtGhs(PACKAGES[0].price)} for {fmtInt(PACKAGES[0].units)} SMS.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button as={Link} to="/register" size="lg" variant="outline" className="border-transparent" icon={ArrowRight}>Create free account</Button>
              <Link to="/pricing" className="inline-flex h-11 items-center justify-center rounded-[11px] border border-white/40 px-5 text-sm font-semibold text-white transition hover:bg-white/10">See pricing</Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export function PublicPricing() {
  return (
    <div className="min-h-screen bg-white">
      <TopBar />
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">Simple, transparent pricing</h1>
          <p className="mt-3 text-navy-600">Buy SMS credits that match your volume. No monthly lock-in, no hidden fees.</p>
        </div>
        <div className="mt-12 grid gap-5 lg:grid-cols-4">
          {PACKAGES.map((p) => (
            <div key={p.name} className={`relative rounded-2xl border bg-white p-6 shadow-card ${p.popular ? "border-brand-500 ring-1 ring-brand-500" : "border-[#efe7dd]"}`}>
              {p.popular && <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">Most popular</span>}
              <h3 className="text-lg font-bold text-navy-900">{p.name}</h3>
              <p className="mt-2 font-display text-3xl font-extrabold text-navy-900">{fmtGhs(p.price)}</p>
              <p className="mt-1 text-sm text-navy-600">{fmtInt(p.units)} SMS &middot; {fmtGhs(p.perSms)}/SMS</p>
              <ul className="mt-5 space-y-2.5">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm text-navy-700"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" /> {f}</li>)}
              </ul>
              <Button as={Link} to="/register" className="mt-6 w-full" variant={p.popular ? "primary" : "outline"}>Choose {p.name}</Button>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-navy-600">Enterprise and custom volumes are available on request.</p>
      </section>
      <Footer />
    </div>
  );
}

export function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-surface-muted px-5 text-center">
      <div>
        <Logo className="mx-auto" />
        <p className="mt-8 font-display text-6xl font-extrabold text-navy-900">404</p>
        <p className="mt-2 text-navy-600">We couldn&apos;t find that page.</p>
        <Button as={Link} to="/" className="mt-6" icon={ArrowRight}>Back to home</Button>
      </div>
    </div>
  );
}
