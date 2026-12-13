// Personal Account Rewards, Loyalty Tiers & WhatsApp Referral Hub (/app/rewards)
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Gift, Sparkles, Trophy, CheckCircle2, Circle, Copy, Check, Share2,
  ArrowRight, ShieldCheck, Wallet,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Progress from "../../components/ui/Progress";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useWallet } from "../../lib/wallet.jsx";
import { useHistory } from "../../services/provider";
import { fetchSmsMessages } from "../../services/smsGateway";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import {
  LOYALTY_TIERS, computeLifetimeSpend, computeLoyaltyTier, computeMilestones,
  referralCodeForUser, buildReferralUrl, buildWhatsAppShareUrl,
} from "../../lib/engagement";
import { fmtGhs } from "../../lib/format";
import { cn } from "../../lib/cn";

export default function Rewards() {
  const toast = useToast();
  const { user } = useAuth();
  const { cash, ledger } = useWallet();
  const smmOrders = useHistory("smm");
  const smsOrders = useHistory("sms");
  const emailOrders = useHistory("email");
  const [outboundSms, setOutboundSms] = useState([]);
  const [apiKeyCount, setApiKeyCount] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchSmsMessages(100).then((rows) => { if (alive) setOutboundSms(rows || []); });
    if (isSupabaseConfigured && supabase && user?.id) {
      supabase
        .from("api_keys")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "active")
        .then(({ count }) => { if (alive && typeof count === "number") setApiKeyCount(count); });
    }
    return () => { alive = false; };
  }, [user?.id]);

  const lifetimeSpend = useMemo(
    () => computeLifetimeSpend({ smmOrders, smsOrders, emailOrders, outboundSms }),
    [smmOrders, smsOrders, emailOrders, outboundSms]
  );

  const loyalty = useMemo(() => computeLoyaltyTier(lifetimeSpend), [lifetimeSpend]);
  const milestones = useMemo(
    () => computeMilestones({ userId: user?.id, cash, ledger, smmOrders, smsOrders, emailOrders, outboundSms, apiKeyCount }),
    [user?.id, cash, ledger, smmOrders, smsOrders, emailOrders, outboundSms, apiKeyCount]
  );

  const refCode = referralCodeForUser(user?.id);
  const refUrl = buildReferralUrl(refCode);
  const waUrl = buildWhatsAppShareUrl(refUrl, refCode);

  const copyRef = () => {
    navigator.clipboard?.writeText(refUrl);
    setCopied(true);
    toast.success("Personal invite link copied!");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* ── Volta & Gold Loyalty Hero ─────────────────────────────────────── */}
      <section className="on-night nb-night relative overflow-hidden rounded-3xl border border-white/10 px-6 py-7 text-white shadow-card sm:px-8 sm:py-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ background: "var(--nb-hero-signal, #e9a52c)" }}
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/90">
              <Trophy size={13} style={{ color: "var(--nb-hero-signal, #e9a52c)" }} />
              <span>NexBridge Loyalty · {loyalty.current.name} Tier</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Unlock perks as you grow &amp; invite friends.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              Every GHS spent across SMS numbers, email codes, Digital Store packages, social growth, and TxtConnect SMS counts toward your lifetime tier.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button
                as={Link}
                to="/app/store"
                icon={Sparkles}
                className="!text-night hover:brightness-110"
                style={{ backgroundColor: "var(--nb-hero-signal, #e9a52c)" }}
              >
                Explore Digital Store
              </Button>
              <Button
                as={Link}
                to="/app/wallet"
                variant="outline"
                icon={Wallet}
                className="border-white/20 bg-white/[0.06] text-white hover:bg-white/15"
              >
                Top up wallet ({fmtGhs(cash)})
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/[0.06] p-5 backdrop-blur-sm sm:min-w-[290px]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/60">Lifetime spend</span>
              <span className="font-mono font-semibold text-emerald-300">{loyalty.progressPct}% to {loyalty.next ? loyalty.next.name : "Max"}</span>
            </div>
            <p className="mt-1 font-display text-3xl font-bold tracking-tight text-white tabular">{fmtGhs(loyalty.spend)}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(4, loyalty.progressPct)}%`, backgroundColor: "var(--nb-hero-signal, #e9a52c)" }}
              />
            </div>
            <p className="mt-2.5 text-xs text-white/65">
              {loyalty.next
                ? <>Spend <strong className="font-mono text-white">{fmtGhs(loyalty.remaining)}</strong> more to unlock <strong>{loyalty.next.name}</strong>.</>
                : "You've reached our highest VIP Volta tier!"}
            </p>
          </div>
        </div>
      </section>

      {/* ── Milestones + WhatsApp Referral Card ──────────────────────────── */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={`Personal milestones (${milestones.completed}/${milestones.total})`}
            subtitle="Complete these steps to get the most out of your Personal Account"
            action={<Badge tone={milestones.pct === 100 ? "green" : "blue"}>{milestones.pct}% complete</Badge>}
          />
          <CardBody className="space-y-4">
            <Progress value={milestones.pct} tone={milestones.pct === 100 ? "green" : "brand"} />
            <div className="divide-y divide-line-soft rounded-xl border border-line">
              {milestones.items.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-start gap-3">
                    {m.done ? (
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle size={18} className="mt-0.5 shrink-0 text-navy-300" />
                    )}
                    <div>
                      <p className={cn("text-sm font-semibold", m.done ? "text-navy-500 line-through" : "text-navy-900")}>
                        {m.title}
                      </p>
                      <p className="text-xs text-navy-500">{m.desc}</p>
                    </div>
                  </div>
                  {m.done ? (
                    <Badge tone="green">Completed</Badge>
                  ) : (
                    <Button as={Link} to={m.to} size="sm" variant="outline" iconRight={ArrowRight}>
                      {m.cta}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* Share & Refer Card */}
        <Card className="h-fit">
          <CardHeader title="Invite friends" subtitle="Share NexBridge Connect on WhatsApp or copy your personal link" />
          <CardBody className="space-y-4">
            <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
                <Gift size={20} />
              </span>
              <p className="mt-2.5 text-xs font-medium uppercase tracking-wider text-brand-700">Your personal code</p>
              <p className="mt-0.5 font-mono text-xl font-bold tracking-wider text-navy-900">{refCode}</p>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted px-3 py-2">
              <code className="truncate font-mono text-xs text-navy-700">{refUrl}</code>
              <Button size="sm" variant="ghost" icon={copied ? Check : Copy} onClick={copyRef}>
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>

            <div className="grid gap-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-semibold text-white shadow-xs transition hover:brightness-95"
              >
                <Share2 size={15} /> Share on WhatsApp
              </a>
              <Button variant="outline" className="w-full" icon={Copy} onClick={copyRef}>
                Copy invite link
              </Button>
            </div>

            <p className="flex items-start gap-1.5 text-[11.5px] text-navy-500">
              <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-600" />
              Friends get instant access to Ghana GHS wallets, SMS verifications, Canva Pro &amp; Prime Video subscriptions.
            </p>
          </CardBody>
        </Card>
      </div>

      {/* ── 5-Tier Ladder ─────────────────────────────────────────────────── */}
      <div>
        <h2 className="mb-3 font-display text-base font-bold text-navy-900">Loyalty tiers &amp; perks</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {LOYALTY_TIERS.map((tier, idx) => {
            const unlocked = idx <= loyalty.tierIndex;
            const isCurrent = idx === loyalty.tierIndex;
            return (
              <Card
                key={tier.id}
                className={cn(
                  "flex flex-col justify-between transition",
                  isCurrent && "border-brand-500 ring-2 ring-brand-500/20"
                )}
              >
                <CardBody className="space-y-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={isCurrent ? "green" : unlocked ? "blue" : "navy"}>
                      {isCurrent ? "Current" : unlocked ? "Unlocked" : "Locked"}
                    </Badge>
                    <span className="font-mono text-xs font-semibold text-navy-500">{fmtGhs(tier.minSpend)}+</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-navy-900">{tier.name}</h3>
                  <ul className="space-y-1.5 text-xs text-navy-600">
                    {tier.perks.map((p) => (
                      <li key={p} className="flex items-start gap-1.5">
                        <CheckCircle2 size={12} className={cn("mt-0.5 shrink-0", unlocked ? "text-emerald-600" : "text-navy-300")} />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
