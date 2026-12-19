import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  TrendingUp, Smartphone, Mail, Wallet, ArrowUpRight,
  Clock, Copy, Sparkles, ArrowDownLeft, RotateCcw, Code2, Send, Zap,
  Layers, IdCard, Users2, Building2, CheckCircle2, Trophy, Gift, ShoppingBag, ArrowRight, RefreshCw,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import DeltaFlow from "../../components/DeltaFlow";
import PersonalLiveHub from "../../components/PersonalLiveHub";
import { AreaTrend } from "../../components/charts/Charts";
import { useToast } from "../../components/ui/Toast.jsx";
import { useSystemConfig } from "../../lib/systemConfig.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useTheme } from "../../lib/theme.jsx";
import { useWallet } from "../../lib/wallet.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { useHistory } from "../../services/provider";
import { fetchSmsMessages } from "../../services/smsGateway";
import { computeLifetimeSpend, computeLoyaltyTier, computeMilestones } from "../../lib/engagement";
import { fmtGhs, fmtInt, relTime } from "../../lib/format";
import { COLORS } from "../../data/mock";

function greetingForNow() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const PRODUCT_META = {
  smm: { label: "SMM", tone: "navy", icon: TrendingUp, to: "/app/growth/orders" },
  sms: { label: "SMS", tone: "amber", icon: Smartphone, to: "/app/verify/sms" },
  email: { label: "Email", tone: "green", icon: Mail, to: "/app/verify/email" },
};

export default function Dashboard() {
  const toast = useToast();
  const { user } = useAuth();
  const { dashboardWidgets } = useTheme();
  const [adminPreviewMode, setAdminPreviewMode] = useState(() => {
    try { return sessionStorage.getItem("nxb.admin.preview_mode") === "organization" ? "organization" : "personal"; } catch { return "personal"; }
  });
  useEffect(() => {
    const onPreview = (e) => setAdminPreviewMode(e?.detail === "organization" ? "organization" : "personal");
    window.addEventListener("nxb:admin-preview-change", onPreview);
    return () => window.removeEventListener("nxb:admin-preview-change", onPreview);
  }, []);
  const { impersonation } = useSystemConfig();
  const viewedCustomer = user?.role === "admin" ? impersonation : null;
  const isOrgMode = viewedCustomer
    ? viewedCustomer.accountType === "organization"
    : user?.role === "admin"
      ? adminPreviewMode === "organization"
      : user?.account_type === "organization";
  const orgName = viewedCustomer?.customerName || (user?.org_name || "").trim() || "Your Organization";
  const personalLabel = null;
  const { cash: ownWalletCash, ledger, loading: walletLoading } = useWallet();
  const cash = viewedCustomer ? viewedCustomer.cash : ownWalletCash;
  const smmOrders = useHistory("smm");
  const smsOrders = useHistory("sms");
  const emailOrders = useHistory("email");
  const [outboundSms, setOutboundSms] = useState([]);
  const [apiKeyCount, setApiKeyCount] = useState(0);
  const [livePulse, setLivePulse] = useState(false);

  // Load active API key count, outbound SMS log & subscribe to Supabase Realtime for orders
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) return undefined;
    let alive = true;

    supabase
      .from("api_keys")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "active")
      .then(({ count }) => {
        if (alive && typeof count === "number") setApiKeyCount(count);
      });

    fetchSmsMessages(50).then((rows) => {
      if (alive) setOutboundSms(rows || []);
    });

    const channel = supabase
      .channel(`dashboard-orders-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "smm_orders", filter: `user_id=eq.${user.id}` }, () => {
        setLivePulse(true);
        setTimeout(() => setLivePulse(false), 1800);
        window.dispatchEvent(new Event("nxb:wallet-refresh"));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "sms_orders", filter: `user_id=eq.${user.id}` }, () => {
        setLivePulse(true);
        setTimeout(() => setLivePulse(false), 1800);
        window.dispatchEvent(new Event("nxb:wallet-refresh"));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "email_orders", filter: `user_id=eq.${user.id}` }, () => {
        setLivePulse(true);
        setTimeout(() => setLivePulse(false), 1800);
        window.dispatchEvent(new Event("nxb:wallet-refresh"));
      })
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const activeVerifications = useMemo(() => {
    const waitingSms = smsOrders
      .filter((o) => o.status === "waiting" || o.status === "received")
      .slice(0, 4)
      .map((o) => ({
        key: `sms-${o.id}`,
        kind: "sms",
        title: `${o.service_name || o.service} · ${o.country_name || o.country}`,
        target: o.number,
        code: o.code,
        status: o.status,
        at: o.created_at,
        to: "/app/verify/sms",
      }));
    const waitingEmail = emailOrders
      .filter((o) => o.status === "waiting" || o.status === "received")
      .slice(0, 4)
      .map((o) => ({
        key: `email-${o.id}`,
        kind: "email",
        title: `${o.site} · ${o.domain}`,
        target: o.email,
        code: o.code,
        status: o.status,
        at: o.created_at,
        to: "/app/verify/email",
      }));
    return [...waitingSms, ...waitingEmail]
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 5);
  }, [smsOrders, emailOrders]);

  const recentOrders = useMemo(() => {
    const all = [
      ...smmOrders.map((o) => ({
        id: `smm-${o.order}`,
        ref: `#${o.order}`,
        kind: "smm",
        title: o.name || `Service #${o.service}`,
        sub: `${o.category || "SMM"} · Qty ${o.quantity}`,
        amount: Number(o.sell ?? o.cost ?? 0),
        status: o.status,
        at: o.created_at,
      })),
      ...smsOrders.map((o) => ({
        id: `sms-${o.id}`,
        ref: o.id,
        kind: "sms",
        title: `${o.service_name || o.service} (${o.country_name || o.country})`,
        sub: o.code ? `Code: ${o.code}` : o.number || "Waiting for code",
        amount: Number(o.sell ?? o.cost ?? 0),
        status: o.status,
        at: o.created_at,
      })),
      ...emailOrders.map((o) => ({
        id: `email-${o.id}`,
        ref: o.id,
        kind: "email",
        title: `${o.site} (${o.domain})`,
        sub: o.code ? `Code: ${o.code}` : o.email || "Waiting for email",
        amount: Number(o.sell ?? o.cost ?? 0),
        status: o.status,
        at: o.created_at,
      })),
    ];
    return all.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);
  }, [smmOrders, smsOrders, emailOrders]);

  const waitingCount = useMemo(
    () =>
      smsOrders.filter((o) => o.status === "waiting").length +
      emailOrders.filter((o) => o.status === "waiting").length +
      smmOrders.filter((o) => ["Pending", "In progress", "Processing"].includes(o.status)).length,
    [smmOrders, smsOrders, emailOrders]
  );

  const totalOrders = smmOrders.length + smsOrders.length + emailOrders.length;
  const viewedPersonalName = viewedCustomer && !isOrgMode ? viewedCustomer.customerName : "";
  const firstName = (viewedPersonalName || user?.full_name || user?.name || "").split(" ")[0] || "there";

  // 7-day spend & order pulse series
  const pulse7d = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-GB", { weekday: "short" });
      days.push({ key, label, spend: 0, orders: 0 });
    }
    const byKey = new Map(days.map((d) => [d.key, d]));
    const bumpOrder = (at) => {
      if (!at) return;
      const b = byKey.get(String(at).slice(0, 10));
      if (b) b.orders += 1;
    };
    smmOrders.forEach((o) => bumpOrder(o.created_at));
    smsOrders.forEach((o) => bumpOrder(o.created_at));
    emailOrders.forEach((o) => bumpOrder(o.created_at));
    ledger.forEach((e) => {
      if (e.type !== "debit" || !e.date) return;
      const b = byKey.get(String(e.date).slice(0, 10));
      if (b) b.spend = Math.round((b.spend + Number(e.amount || 0)) * 100) / 100;
    });
    return days;
  }, [smmOrders, smsOrders, emailOrders, ledger]);

  const spend7d = useMemo(() => pulse7d.reduce((a, d) => a + d.spend, 0), [pulse7d]);
  const deliveredOutbound = useMemo(
    () => outboundSms.filter((m) => m.status === "delivered").length,
    [outboundSms]
  );
  const outboundDeliveryRate = outboundSms.length
    ? `${Math.round((deliveredOutbound / outboundSms.length) * 100)}%`
    : "—";

  const quickModules = isOrgMode
    ? [
        {
          to: "/app/bulk-sms",
          icon: Layers,
          title: "Bulk SMS Campaigns",
          desc: "Upload CSV/TXT lists and launch multi-recipient SMS broadcasts.",
          stat: `${fmtInt(outboundSms.length)} sent`,
          cta: "New campaign",
        },
        {
          to: "/app/senders",
          icon: IdCard,
          title: "Branded Sender IDs",
          desc: "Register and manage official business sender names across networks.",
          stat: orgName,
          cta: "Manage IDs",
        },
        {
          to: "/app/contacts",
          icon: Users2,
          title: "Contacts & Groups",
          desc: "Organize customer lists, segments, and CSV imports for campaigns.",
          stat: "Audience hub",
          cta: "Open contacts",
        },
        {
          to: "/app/team",
          icon: Building2,
          title: "Team & Organization",
          desc: "Manage team seats, roles, organization profile, and API keys.",
          stat: `${apiKeyCount} API key${apiKeyCount === 1 ? "" : "s"}`,
          cta: "Manage team",
        },
      ]
    : [
        {
          to: "/app/verify/sms",
          icon: Smartphone,
          title: "Foreign SMS Numbers",
          desc: "One-time verification numbers with auto-retry and instant refunds.",
          stat: `${smsOrders.filter((o) => o.status === "waiting").length} waiting`,
          cta: "Get number",
        },
        {
          to: "/app/verify/email",
          icon: Mail,
          title: "Disposable Email Codes",
          desc: "Temporary inboxes for one-time signup and verification emails.",
          stat: `${emailOrders.filter((o) => o.status === "waiting").length} active`,
          cta: "Get inbox",
        },
        {
          to: "/app/growth",
          icon: TrendingUp,
          title: "Social Growth (SMM)",
          desc: "Followers, likes, views & custom comments across major platforms.",
          stat: `${smmOrders.length} order${smmOrders.length === 1 ? "" : "s"}`,
          cta: "New order",
        },
        {
          to: "/app/api-keys",
          icon: Code2,
          title: "Reseller API v2",
          desc: "Standard POST v2 API for scripts, bots, and reseller panels.",
          stat: `${apiKeyCount} active key${apiKeyCount === 1 ? "" : "s"}`,
          cta: "Manage keys",
        },
      ];

  const copyText = (val, label) => {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    toast.success(`${label} copied`);
  };

  const lifetimeSpend = useMemo(
    () => computeLifetimeSpend({ smmOrders, smsOrders, emailOrders, outboundSms }),
    [smmOrders, smsOrders, emailOrders, outboundSms]
  );
  const loyalty = useMemo(() => computeLoyaltyTier(lifetimeSpend), [lifetimeSpend]);
  const milestones = useMemo(
    () => computeMilestones({ userId: user?.id, cash, ledger, smmOrders, smsOrders, emailOrders, outboundSms, apiKeyCount }),
    [user?.id, cash, ledger, smmOrders, smsOrders, emailOrders, outboundSms, apiKeyCount]
  );
  const latestReceivedOtp = useMemo(
    () => activeVerifications.find((v) => v.status === "received" && v.code) || null,
    [activeVerifications]
  );
  const buyAgainItems = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const o of smsOrders) {
      const key = `sms-${o.service}-${o.country}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, kind: "SMS", title: `${o.service_name || o.service} (${o.country_name || o.country})`, price: Number(o.sell ?? o.cost ?? 0), to: "/app/verify/sms" });
      if (out.length >= 2) break;
    }
    for (const o of emailOrders) {
      const key = `em-${o.site}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, kind: "Email", title: `${o.site} (@${o.domain})`, price: Number(o.sell ?? o.cost ?? 0), to: "/app/verify/email" });
      if (out.length >= 3) break;
    }
    for (const o of smmOrders) {
      const key = `smm-${o.service}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, kind: o.type === "Package" ? "Store" : "SMM", title: o.name || `Service #${o.service}`, price: Number(o.sell ?? o.cost ?? 0), to: o.type === "Package" ? "/app/store" : "/app/growth" });
      if (out.length >= 4) break;
    }
    return out;
  }, [smsOrders, emailOrders, smmOrders]);

  return (
    <>
      {/* Live Personal Smart Engagement Strip */}
      {!isOrgMode && (
        latestReceivedOtp ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 size={15} className="text-emerald-600" />
              New verification code for <strong>{latestReceivedOtp.title}</strong>:
              <code className="rounded bg-white px-2 py-0.5 font-mono text-sm font-bold text-emerald-800">{latestReceivedOtp.code}</code>
            </span>
            <Button size="sm" icon={Copy} onClick={() => copyText(latestReceivedOtp.code, "Verification code")}>Copy code</Button>
          </div>
        ) : !walletLoading && cash < 10 ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
            <span className="inline-flex items-center gap-2 font-medium">
              <Sparkles size={15} className="text-amber-600" />
              Wallet balance is <strong className="font-mono">{fmtGhs(cash)}</strong> — top up to unlock instant SMS numbers, outbound SMS, and Digital Store apps.
            </span>
            <div className="flex items-center gap-2">
              <Button as={Link} to="/app/store" size="sm" variant="ghost">Browse Digital Store</Button>
              <Button as={Link} to="/app/wallet" size="sm" icon={Wallet}>Top up GHS</Button>
            </div>
          </div>
        ) : (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-200/70 bg-brand-50/40 px-4 py-2.5 text-xs text-navy-800">
            <span className="inline-flex items-center gap-2 font-medium">
              <ShoppingBag size={15} className="text-brand-600" />
              <span><strong>New in Digital Store:</strong> Prime Video, Canva Pro, AI accounts &amp; Cloud RDPs starting under GH₵15.</span>
            </span>
            <Button as={Link} to="/app/store" size="sm" variant="outline" iconRight={ArrowRight}>Explore Store</Button>
          </div>
        )
      )}

      {/* Live Volta & Gold Hero */}
      {dashboardWidgets.hero !== false && (
      <section className="on-night nb-night relative mb-6 overflow-hidden rounded-3xl border border-white/10">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[52%] opacity-85 sm:w-[60%]">
          <DeltaFlow className="hidden h-full w-full sm:block" />
          <DeltaFlow className="h-full w-full sm:hidden" labels={false} />
        </div>
        <div className="relative z-10 max-w-[640px] p-6 text-white sm:p-9">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold" style={{ color: "var(--nb-hero-pulse, #f5d488)" }}>
            <span className="relative flex h-2 w-2">
              <span className="nb-ping absolute inline-flex h-full w-full rounded-full" style={{ backgroundColor: "var(--nb-hero-signal, #e9a52c)" }} />
              <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: "var(--nb-hero-signal, #e9a52c)" }} />
            </span>
            {livePulse ? "Live update received" : isOrgMode ? "Organization workspace · Live" : personalLabel ? `${personalLabel} · Personal` : "Personal account · Live"}
          </div>
          <h1 className="font-display text-[28px] font-semibold leading-[1.08] tracking-display text-white sm:text-[36px]">
            {isOrgMode ? orgName : personalLabel ? personalLabel : `${greetingForNow()}, ${firstName}.`}
          </h1>
          <p className="mt-2.5 max-w-[46ch] text-[15px] leading-relaxed text-white/65">
            {isOrgMode
              ? `${viewedCustomer ? "Admin preview of this workspace." : `Signed in as ${firstName}.`} Run bulk SMS campaigns, manage branded sender IDs, and track team messaging from one shared GHS wallet.`
              : "Send quick SMS, grab instant foreign SMS numbers or disposable email codes, and launch social growth orders from your GHS wallet."}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {isOrgMode ? (
              <>
                <Button as={Link} to="/app/bulk-sms" icon={Layers} className="!text-night hover:brightness-110" style={{ backgroundColor: "var(--nb-hero-signal, #e9a52c)" }}>Launch Bulk SMS</Button>
                <Button as={Link} to="/app/quick-sms" variant="outline" icon={Send} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Quick SMS
                </Button>
                <Button as={Link} to="/app/senders" variant="outline" icon={IdCard} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Sender IDs
                </Button>
                <Button as={Link} to="/app/team" variant="outline" icon={Users2} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Team &amp; Org
                </Button>
                <Button as={Link} to="/app/wallet" variant="outline" icon={Wallet} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Top up wallet
                </Button>
              </>
            ) : (
              <>
                <Button as={Link} to="/app/quick-sms" icon={Send} className="!text-night hover:brightness-110" style={{ backgroundColor: "var(--nb-hero-signal, #e9a52c)" }}>Send SMS</Button>
                <Button as={Link} to="/app/growth" variant="outline" icon={TrendingUp} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  New SMM order
                </Button>
                <Button as={Link} to="/app/verify/sms" variant="outline" icon={Smartphone} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Buy SMS number
                </Button>
                <Button as={Link} to="/app/verify/email" variant="outline" icon={Mail} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Email code
                </Button>
                <Button as={Link} to="/app/wallet" variant="outline" icon={Wallet} className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15">
                  Top up wallet
                </Button>
              </>
            )}
          </div>
          <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-5">
            {(isOrgMode
              ? [
                  ["GHS cash balance", walletLoading ? null : fmtGhs(cash)],
                  ["Outbound SMS sent", fmtInt(outboundSms.length)],
                  ["Reseller orders", String(totalOrders)],
                  ["Live API keys", String(apiKeyCount)],
                ]
              : [
                  ["GHS cash balance", walletLoading ? null : fmtGhs(cash)],
                  ["Active / waiting", String(waitingCount)],
                  ["Total orders", String(totalOrders)],
                  ["Live API keys", String(apiKeyCount)],
                ]
            ).map(([k, v]) => (
              <div key={k}>
                {v === null ? (
                  <Skeleton className="h-6 w-24 bg-white/15" />
                ) : (
                  <dd className="font-display text-2xl font-semibold tracking-tight text-white tabular">{v}</dd>
                )}
                <dt className="mt-1 text-xs font-medium text-white/50">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>
      )}

      {/* Primary Strip: Personal Quick-Buy Bar vs Organization Operations KPIs */}
      {dashboardWidgets.quickBuy !== false && (
        isOrgMode ? (
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Outbound SMS sent" value={fmtInt(outboundSms.length)} icon={Send} tone="brand" hint="Via NexBridge SMS gateway" />
            <StatCard label="Delivery rate" value={outboundDeliveryRate} icon={CheckCircle2} tone="green" hint={`${fmtInt(deliveredOutbound)} delivered`} />
            <StatCard label="7-day spend" value={fmtGhs(spend7d)} icon={Wallet} tone="amber" hint="Across all services" />
            <StatCard label="Active API keys" value={fmtInt(apiKeyCount)} icon={Code2} tone="navy" hint="Reseller v2 & integrations" />
          </div>
        ) : (
          <>
            <PersonalLiveHub cash={cash} />

            {/* Personal Engagement Row: Loyalty Tier Progress + 1-Click Buy Again */}
            <div className="mb-6 grid gap-5 lg:grid-cols-3">
              <Card>
                <CardBody className="flex h-full flex-col justify-between gap-3 p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                        <Trophy size={14} /> {loyalty.current.name} Tier
                      </span>
                      <Badge tone="green">{milestones.completed}/{milestones.total} milestones</Badge>
                    </div>
                    <p className="mt-2 font-display text-xl font-bold text-navy-900 tabular">{fmtGhs(loyalty.spend)} <span className="text-xs font-normal text-navy-500">lifetime spend</span></p>
                    <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-sunken">
                      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.max(5, loyalty.progressPct)}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-navy-500">
                      {loyalty.next
                        ? `${fmtGhs(loyalty.remaining)} more to unlock ${loyalty.next.name} perks`
                        : "Top VIP Volta tier unlocked!"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-line-soft pt-3">
                    <Link to="/app/rewards" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline">
                      <Gift size={13} /> Rewards &amp; WhatsApp Invite <ArrowRight size={13} />
                    </Link>
                  </div>
                </CardBody>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader
                  title="Buy again & quick shortcuts"
                  subtitle={buyAgainItems.length ? "1-click repeat of your recent purchases" : "Popular Personal Account destinations"}
                  action={<Button as={Link} to="/app/store" size="sm" variant="ghost" iconRight={ArrowRight}>Digital Store</Button>}
                />
                <CardBody className="grid gap-2.5 pt-1 sm:grid-cols-2">
                  {buyAgainItems.length > 0 ? (
                    buyAgainItems.map((item) => (
                      <Link
                        key={item.key}
                        to={item.to}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 transition hover:border-brand-400 hover:bg-brand-50/30"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Badge tone={item.kind === "SMS" ? "amber" : item.kind === "Email" ? "green" : "navy"}>{item.kind}</Badge>
                            <p className="truncate text-xs font-semibold text-navy-900">{item.title}</p>
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-navy-500">Last paid {fmtGhs(item.price)}</p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700">
                          <RefreshCw size={12} /> Again
                        </span>
                      </Link>
                    ))
                  ) : (
                    [
                      { badge: "Store", tone: "navy", title: "Prime Video & Canva Pro", sub: "Digital subscriptions from GH₵12+", to: "/app/store" },
                      { badge: "SMS", tone: "amber", title: "WhatsApp & Telegram OTPs", sub: "181 apps · Auto-retry enabled", to: "/app/verify/sms" },
                      { badge: "Quick SMS", tone: "green", title: "Send Live Ghana SMS", sub: "Branded Sender ID · GH₵0.04/seg", to: "/app/quick-sms" },
                      { badge: "Rewards", tone: "blue", title: "Invite on WhatsApp", sub: "Share your personal NexBridge code", to: "/app/rewards" },
                    ].map((s) => (
                      <Link
                        key={s.title}
                        to={s.to}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 transition hover:border-brand-400 hover:bg-brand-50/30"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Badge tone={s.tone}>{s.badge}</Badge>
                            <p className="truncate text-xs font-semibold text-navy-900">{s.title}</p>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-navy-500">{s.sub}</p>
                        </div>
                        <ArrowRight size={14} className="shrink-0 text-brand-600 transition group-hover:translate-x-0.5" />
                      </Link>
                    ))
                  )}
                </CardBody>
              </Card>
            </div>
          </>
        )
      )}

      {/* 7-Day Spend & Activity Pulse */}
      {dashboardWidgets.pulseChart !== false && (
      <Card className="mb-6">
        <CardHeader
          title="7-day spend & order pulse"
          subtitle={`Total spent last 7 days: ${fmtGhs(spend7d)}`}
          action={<Button as={Link} to="/app/transactions?tab=cash" size="sm" variant="ghost">View ledger</Button>}
        />
        <CardBody className="pt-2">
          <AreaTrend
            height={170}
            data={pulse7d}
            series={[
              { key: "spend", name: "Spend (GHS)", color: COLORS.brand },
              { key: "orders", name: "Orders", color: COLORS.blue },
            ]}
          />
        </CardBody>
      </Card>
      )}

      {/* Quick Launch Hub */}
      {dashboardWidgets.quickHub !== false && (
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quickModules.map((m) => (
          <Link
            key={m.to}
            to={m.to}
            className="group flex flex-col justify-between rounded-2xl border border-[#efe7dd] bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-pop"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white">
                  <m.icon size={19} strokeWidth={1.8} />
                </span>
                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-navy-600">
                  {m.stat}
                </span>
              </div>
              <h3 className="mt-3.5 text-sm font-semibold text-navy-900">{m.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-navy-600">{m.desc}</p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#f6f1ea] pt-3 text-xs font-semibold text-brand-700">
              <span>{m.cta}</span>
              <ArrowUpRight size={15} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>
        ))}
      </div>
      )}

      {/* Bottom Activity Section: Outbound SMS for Organization vs Reseller Orders & OTPs for Personal */}
      <div className="grid gap-5 lg:grid-cols-3">
        {isOrgMode ? (
          <Card className="lg:col-span-2">
            <CardHeader
              title="Recent outbound SMS"
              subtitle="Live outbound SMS dispatches across your organization"
              action={
                <div className="flex gap-1.5">
                  <Button as={Link} to="/app/bulk-sms" size="sm" variant="ghost">Bulk SMS</Button>
                  <Button as={Link} to="/app/history" size="sm" variant="ghost">Full log</Button>
                </div>
              }
            />
            {outboundSms.length === 0 ? (
              <CardBody className="py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Send size={22} />
                </span>
                <p className="mt-3 text-sm font-semibold text-navy-900">No outbound SMS sent yet</p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-navy-600">
                  Launch a Bulk SMS broadcast or send a Quick SMS — live delivery status will appear here.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button as={Link} to="/app/bulk-sms" size="sm" icon={Layers}>Launch Bulk SMS</Button>
                  <Button as={Link} to="/app/quick-sms" size="sm" variant="outline" icon={Send}>Quick SMS</Button>
                </div>
              </CardBody>
            ) : (
              <div className="divide-y divide-[#f3ece3]">
                {outboundSms.slice(0, 8).map((m) => (
                  <div key={m.id} className="flex items-center gap-3.5 px-5 py-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-navy-700">
                      <Send size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone="navy">{m.sender}</Badge>
                        <p className="truncate font-mono text-xs font-semibold text-navy-900">{m.recipient}</p>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-navy-500">{m.content}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xs font-semibold text-navy-900">{fmtGhs(m.cost)}</p>
                      <div className="mt-1 flex items-center justify-end gap-1.5">
                        <Badge status={m.status} />
                        <span className="hidden text-[11px] text-navy-400 sm:inline">{relTime(m.date)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ) : (
          <Card className="lg:col-span-2">
            <CardHeader
              title="Live orders & activity"
              subtitle="SMM orders, SMS numbers, and email codes"
              action={
                <div className="flex gap-1.5">
                  <Button as={Link} to="/app/growth/orders" size="sm" variant="ghost">SMM</Button>
                  <Button as={Link} to="/app/verify/sms" size="sm" variant="ghost">SMS</Button>
                  <Button as={Link} to="/app/verify/email" size="sm" variant="ghost">Email</Button>
                </div>
              }
            />
            {recentOrders.length === 0 ? (
              <CardBody className="py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Sparkles size={22} />
                </span>
                <p className="mt-3 text-sm font-semibold text-navy-900">No orders yet</p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-navy-600">
                  Place your first social growth order or grab a virtual SMS number — live status updates and OTP codes will appear right here.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button as={Link} to="/app/growth" size="sm" icon={TrendingUp}>New SMM order</Button>
                  <Button as={Link} to="/app/verify/sms" size="sm" variant="outline" icon={Smartphone}>Buy SMS number</Button>
                </div>
              </CardBody>
            ) : (
              <div className="divide-y divide-[#f3ece3]">
                {recentOrders.map((o) => {
                  const meta = PRODUCT_META[o.kind];
                  const Icon = meta.icon;
                  return (
                    <Link key={o.id} to={meta.to} className="flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-surface-muted/70">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-navy-700">
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <p className="truncate text-sm font-medium text-navy-900">{o.title}</p>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-navy-500">
                          {o.ref} · {o.sub}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-xs font-semibold text-navy-900">{fmtGhs(o.amount)}</p>
                        <div className="mt-1 flex items-center justify-end gap-1.5">
                          <Badge status={o.status} />
                          <span className="hidden text-[11px] text-navy-400 sm:inline">{relTime(o.at)}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        {/* Right rail: Active OTP codes (Personal only) + Recent Wallet Ledger */}
        <div className="space-y-5">
          {!isOrgMode && (
          <Card>
            <CardHeader
              title="Recent verifications"
              subtitle="Instant copy for received OTPs"
              action={<Button as={Link} to="/app/verify/sms" size="sm" variant="ghost">Open</Button>}
            />
            {activeVerifications.length === 0 ? (
              <CardBody className="py-8 text-center">
                <Clock size={20} className="mx-auto text-navy-300" />
                <p className="mt-2 text-xs text-navy-600">No active SMS numbers or email inboxes.</p>
                <Button as={Link} to="/app/verify/sms" size="sm" variant="outline" className="mt-3">
                  Get a number
                </Button>
              </CardBody>
            ) : (
              <div className="divide-y divide-[#f3ece3]">
                {activeVerifications.map((v) => (
                  <div key={v.key} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-navy-900">{v.title}</p>
                      <Badge status={v.status} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs text-navy-600">{v.target}</span>
                      {v.code ? (
                        <button
                          type="button"
                          onClick={() => copyText(v.code, "Verification code")}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                        >
                          {v.code} <Copy size={11} />
                        </button>
                      ) : (
                        <Link to={v.to} className="text-[11px] font-semibold text-brand-700 hover:underline">
                          Waiting…
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          )}

          <Card>
            <CardHeader
              title="Wallet activity"
              subtitle={`Balance: ${fmtGhs(cash)}`}
              action={<Button as={Link} to="/app/transactions?tab=cash" size="sm" variant="ghost">Ledger</Button>}
            />
            {ledger.length === 0 ? (
              <CardBody className="py-8 text-center">
                <Wallet size={20} className="mx-auto text-navy-300" />
                <p className="mt-2 text-xs text-navy-600">No cash transactions yet.</p>
                <Button as={Link} to="/app/wallet" size="sm" variant="outline" className="mt-3">
                  Top up GHS
                </Button>
              </CardBody>
            ) : (
              <div className="divide-y divide-[#f3ece3]">
                {ledger.slice(0, 5).map((e) => {
                  const isCredit = e.type === "credit";
                  const isRefund = isCredit && /(refund|reversal|cancel)/i.test(e.memo || "");
                  return (
                    <div key={e.id} className="flex items-center gap-3 px-5 py-3">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          isRefund
                            ? "bg-navy-50 text-navy-700"
                            : isCredit
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {isRefund ? <RotateCcw size={14} /> : isCredit ? <ArrowDownLeft size={14} /> : <Send size={14} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-navy-900">{e.memo}</p>
                        <p className="font-mono text-[11px] text-navy-400">{relTime(e.date)}</p>
                      </div>
                      <span className={`font-mono text-xs font-semibold ${isCredit ? "text-emerald-700" : "text-navy-900"}`}>
                        {isCredit ? "+" : "−"}{fmtGhs(e.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
