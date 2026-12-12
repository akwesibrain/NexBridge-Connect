import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  TrendingUp, Smartphone, Mail, Wallet, KeyRound, ArrowRight, ArrowUpRight,
  CheckCircle2, Clock, Copy, Sparkles, ArrowDownLeft, RotateCcw, Code2, Send,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import DeltaFlow from "../../components/DeltaFlow";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useWallet } from "../../lib/wallet.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { useHistory } from "../../services/provider";
import { fmtGhs, relTime } from "../../lib/format";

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
  const { cash, ledger, loading: walletLoading } = useWallet();
  const smmOrders = useHistory("smm");
  const smsOrders = useHistory("sms");
  const emailOrders = useHistory("email");
  const [apiKeyCount, setApiKeyCount] = useState(0);
  const [livePulse, setLivePulse] = useState(false);

  // Load active API key count & subscribe to Supabase Realtime for orders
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
  const firstName = (user?.full_name || user?.name || "").split(" ")[0] || "there";

  const steps = [
    {
      done: cash > 0 || ledger.some((l) => l.type === "credit"),
      title: "Fund your GHS wallet",
      desc: "Add cash balance to pay for SMM orders, virtual SMS numbers, and email codes.",
      to: "/app/wallet",
      cta: "Top up wallet",
    },
    {
      done: totalOrders > 0,
      title: "Place your first order or verification",
      desc: "Launch social growth campaigns or rent a foreign number for instant OTPs.",
      to: "/app/verify/sms",
      cta: "Buy SMS number",
    },
    {
      done: apiKeyCount > 0,
      title: "Generate a live API key",
      desc: "Automate orders or resell through your own apps with our v2 REST API.",
      to: "/app/api-keys",
      cta: "Create API key",
    },
  ];
  const completedSteps = steps.filter((s) => s.done).length;
  const showOnboarding = completedSteps < steps.length;

  const quickModules = [
    {
      to: "/app/growth",
      icon: TrendingUp,
      title: "Social Growth (SMM)",
      desc: "Followers, likes, views & custom comments across major platforms.",
      stat: `${smmOrders.length} order${smmOrders.length === 1 ? "" : "s"}`,
      cta: "New order",
    },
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

  return (
    <>
      {/* Live Dawn Hero */}
      <section
        className="relative mb-6 overflow-hidden rounded-[22px] border border-[#f1dfd0]"
        style={{ background: "linear-gradient(104deg, #ffe4d0 0%, #ffd8c4 52%, #ffe0e6 100%)" }}
      >
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[52%] sm:w-[62%]">
          <DeltaFlow className="hidden h-full w-full sm:block" />
          <DeltaFlow className="h-full w-full sm:hidden" labels={false} />
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(100deg, rgba(255,250,245,.90) 0%, rgba(255,250,245,.56) 44%, rgba(255,250,245,0) 68%)" }}
        />
        <div className="relative z-10 max-w-[620px] p-6 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#7a4726] ring-1 ring-[#e8c6b0]">
            <span className="relative flex h-2 w-2">
              <span className="nb-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {livePulse ? "Live update received" : "Connected · Live workspace"}
          </div>
          <h1 className="font-display text-[26px] font-bold leading-[1.12] tracking-tight text-[#3a2318] sm:text-[32px]">
            {greetingForNow()}, {firstName}.
          </h1>
          <p className="mt-2.5 max-w-[44ch] text-[15px] leading-relaxed text-[#6b4a37]">
            Launch social growth orders, grab instant foreign SMS numbers or disposable email codes, and manage everything from one GHS wallet.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button as={Link} to="/app/growth" icon={TrendingUp}>New SMM order</Button>
            <Button as={Link} to="/app/verify/sms" variant="outline" icon={Smartphone} className="border-[#e4b79e] bg-white/80 text-[#8a4228] hover:bg-white">
              Buy SMS number
            </Button>
            <Button as={Link} to="/app/verify/email" variant="outline" icon={Mail} className="border-[#e4b79e] bg-white/80 text-[#8a4228] hover:bg-white">
              Email code
            </Button>
            <Button as={Link} to="/app/wallet" variant="outline" icon={Wallet} className="border-[#e4b79e] bg-white/80 text-[#8a4228] hover:bg-white">
              Top up wallet
            </Button>
          </div>
          <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-3">
            {[
              ["GHS cash balance", walletLoading ? null : fmtGhs(cash)],
              ["Active / waiting", String(waitingCount)],
              ["Total orders", String(totalOrders)],
              ["Live API keys", String(apiKeyCount)],
            ].map(([k, v]) => (
              <div key={k}>
                {v === null ? (
                  <Skeleton className="h-6 w-24 bg-[#f0cbb4]" />
                ) : (
                  <dd className="font-mono text-xl font-semibold tracking-tight text-[#3a2318]">{v}</dd>
                )}
                <dt className="mt-1 text-xs font-medium text-[#7a4726]">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Onboarding Checklist for new accounts */}
      {showOnboarding && (
        <Card className="mb-6 border-brand-200/80 bg-gradient-to-r from-white to-brand-50/35">
          <CardHeader
            title="Get started in 3 quick steps"
            subtitle={`${completedSteps} of ${steps.length} completed`}
            action={<Badge tone="blue">{Math.round((completedSteps / steps.length) * 100)}% ready</Badge>}
          />
          <div className="grid divide-y divide-[#f3ece3] md:grid-cols-3 md:divide-x md:divide-y-0">
            {steps.map((s, idx) => (
              <div key={s.title} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    {s.done ? (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2 size={15} />
                      </span>
                    ) : (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-100 font-mono text-xs font-bold text-brand-700">
                        {idx + 1}
                      </span>
                    )}
                    <p className={`text-sm font-semibold ${s.done ? "text-navy-500 line-through" : "text-navy-900"}`}>
                      {s.title}
                    </p>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-navy-600">{s.desc}</p>
                </div>
                <div className="mt-4">
                  <Button as={Link} to={s.to} size="sm" variant={s.done ? "ghost" : "outline"} icon={ArrowRight}>
                    {s.done ? "View" : s.cta}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Quick Launch Hub */}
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

      {/* Live Orders + Active OTPs + Wallet Ledger */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Recent Orders across SMM / SMS / Email */}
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

        {/* Right rail: Active OTP codes + Recent Wallet Ledger */}
        <div className="space-y-5">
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
