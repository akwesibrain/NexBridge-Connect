import { Link } from "react-router-dom";
import { Send, Upload, CreditCard, ArrowRight, ArrowUpRight, FileText, Plus } from "lucide-react";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Progress from "../../components/ui/Progress";
import Skeleton, { SkeletonCircle } from "../../components/ui/Skeleton";
import { useMockLoad } from "../../lib/useMockLoad";
import DeltaFlow from "../../components/DeltaFlow";
import { AreaTrend, Donut } from "../../components/charts/Charts";
import { fmtInt, fmtPct, fmtGhs, relTime } from "../../lib/format";
import { useAuth } from "../../lib/auth.jsx";
import { usePlatformControls } from "../../lib/platformControls.jsx";
import {
  ORG, VOLUME_MONTHLY, DELIVERY_SPLIT, MESSAGES, CAMPAIGNS, TRANSACTIONS, COLORS,
} from "../../data/mock";

const DELIVERED_TODAY = 1214880;
const IN_TRANSIT_NOW = 40000;

const RESUME_ITEMS = [
  { to: "/app/bulk-sms", icon: FileText, title: "Finish “November Promo”", detail: "Draft with 18,420 recipients" },
  { to: "/app/import", icon: Upload, title: "Import contacts", detail: "From a CSV or Excel file" },
  { to: "/app/buy-credits", icon: CreditCard, title: "Top up credits", detail: `${fmtInt(ORG.credits)} left this month` },
];

const greetingForHour = (hour) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

function TodayHero({ isLoading }) {
  const { user } = useAuth();
  const { impersonation } = usePlatformControls();
  const firstName = (impersonation?.customerContact || user?.name || ORG.user.name).split(" ")[0];
  const heroFigures = [
    { label: "Delivery rate", value: fmtPct(94.2) },
    { label: "In transit", value: fmtInt(IN_TRANSIT_NOW) },
    { label: "Failed", value: fmtPct(2.7) },
    { label: "Credits left", value: fmtInt(ORG.credits) },
  ];

  return (
    <section className="on-night nb-night relative mb-6 overflow-hidden rounded-3xl text-white shadow-pop">
      <div className="grid lg:grid-cols-[1.05fr_1fr]">
        <div className="relative z-10 p-7 sm:p-9">
          <p className="flex items-center gap-2 text-[13px] text-white/60">
            <span className="relative flex h-2 w-2">
              <span className="nb-ping absolute inline-flex h-full w-full rounded-full bg-gold-400" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-gold-400" />
            </span>
            {greetingForHour(new Date().getHours())}, {firstName}. Live across all networks.
          </p>
          <h1 className="mt-5 max-w-[16ch] font-display text-[34px] font-semibold leading-[1.04] tracking-display sm:text-[46px]">
            {isLoading
              ? <Skeleton className="h-[92px] w-full max-w-md bg-white/10" />
              : <>{fmtInt(DELIVERED_TODAY)} messages reached people today.</>}
          </h1>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-white/60">
            Every send fans out across MTN, Telecel and AirtelTigo. {fmtInt(IN_TRANSIT_NOW)} are still on their way.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Button as={Link} to="/app/quick-sms" variant="gold" icon={Send}>Compose message</Button>
            <Button as={Link} to="/app/reports" variant="night">Open delivery report</Button>
          </div>
        </div>
        <div className="relative min-h-[240px] lg:min-h-0">
          <DeltaFlow idPrefix="hero" className="absolute inset-0 hidden h-full w-full p-4 sm:block" />
          <DeltaFlow idPrefix="hero-sm" labels={false} className="absolute inset-0 h-full w-full p-4 sm:hidden" />
        </div>
      </div>
      <dl className="relative z-10 grid grid-cols-2 border-t border-white/[0.08] sm:grid-cols-4">
        {heroFigures.map((figure, index) => (
          <div key={figure.label} className={`px-7 py-5 sm:px-9 ${index > 0 ? "sm:border-l sm:border-white/[0.08]" : ""} ${index % 2 === 1 ? "border-l border-white/[0.08]" : ""} ${index > 1 ? "border-t border-white/[0.08] sm:border-t-0" : ""}`}>
            <dt className="text-[12.5px] text-white/50">{figure.label}</dt>
            <dd className="mt-1 font-display text-[22px] font-semibold tracking-[-0.02em] text-white tabular">
              {isLoading ? <Skeleton className="mt-1 h-6 w-20 bg-white/10" /> : figure.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ResumeStrip() {
  return (
    <div className="nb-card mb-6 grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {RESUME_ITEMS.map((item) => (
        <Link key={item.to} to={item.to} className="group flex items-center gap-3.5 px-5 py-4 transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-muted/70 sm:first:rounded-l-2xl sm:first:rounded-tr-none sm:last:rounded-r-2xl sm:last:rounded-bl-none">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted text-navy-600 transition group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-700">
            <item.icon size={17} strokeWidth={1.8} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-navy-900">{item.title}</span>
            <span className="block truncate text-[13px] text-navy-500">{item.detail}</span>
          </span>
          <ArrowUpRight size={16} className="ml-auto shrink-0 text-navy-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-600" />
        </Link>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const isLoading = useMockLoad(850);
  const recentMessages = MESSAGES.slice(0, 5);
  const recentCampaigns = CAMPAIGNS.filter((campaign) => campaign.status !== "draft").slice(0, 4);
  const recentTransactions = TRANSACTIONS.slice(0, 4);

  return (
    <>
      <TodayHero isLoading={isLoading} />
      <ResumeStrip />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent messages" subtitle="Latest sends from every sender ID"
            action={<Button as={Link} to="/app/history" size="sm" variant="ghost" iconRight={ArrowRight}>View all</Button>} />
          <div className="divide-y divide-line-soft border-t border-line">
            {isLoading ? Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-5 py-3.5">
                <SkeletonCircle size={34} />
                <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3 w-1/3" /><Skeleton className="h-3 w-3/4" /></div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            )) : recentMessages.map((message) => (
              <div key={message.id} className="flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-surface-muted/50">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-navy-50 font-mono text-[11px] font-medium text-navy-600">{message.sender.slice(0, 2)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-navy-900">
                    <span className="tabular">{message.recipient}</span>
                    <span className="ml-2 font-mono text-[11.5px] font-normal text-navy-400">{message.sender}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-navy-500">{message.content}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge status={message.status} />
                  <p className="text-[11.5px] text-navy-400">{relTime(message.date)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Delivery outcome" subtitle="Last 30 days" />
          <CardBody>
            {isLoading ? (
              <div className="flex flex-col items-center gap-4 py-4">
                <SkeletonCircle size={160} className="!rounded-full" />
                <div className="w-full space-y-2"><Skeleton className="h-3" /><Skeleton className="h-3" /><Skeleton className="h-3 w-2/3" /></div>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Donut data={DELIVERY_SPLIT} height={210} />
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                    <div>
                      <p className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em] text-navy-900 tabular">{fmtPct(94.2)}</p>
                      <p className="mt-1 text-[12px] text-navy-500">delivered</p>
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-2.5 border-t border-line pt-4">
                  {DELIVERY_SPLIT.map((segment) => (
                    <div key={segment.name} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2.5 text-navy-600"><span className="h-2 w-2 rounded-full" style={{ background: segment.color }} /> {segment.name}</span>
                      <span className="font-medium text-navy-900 tabular">{fmtPct(segment.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="SMS volume" subtitle="Sent and delivered, last 6 months"
            action={<Button as={Link} to="/app/reports" size="sm" variant="ghost" iconRight={ArrowRight}>Details</Button>} />
          <CardBody>
            {isLoading ? <Skeleton className="h-[260px] w-full rounded-xl" /> : (
              <AreaTrend data={VOLUME_MONTHLY} series={[
                { key: "sent", name: "Sent", color: COLORS.brand },
                { key: "delivered", name: "Delivered", color: COLORS.green },
              ]} />
            )}
          </CardBody>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="Campaigns" subtitle="Delivered against audience"
            action={<Button as={Link} to="/app/campaigns" size="sm" variant="ghost" iconRight={ArrowRight}>All</Button>} />
          <div className="flex-1 divide-y divide-line-soft border-t border-line">
            {recentCampaigns.map((campaign) => (
              <div key={campaign.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-medium text-navy-900">{campaign.name}</p>
                  <Badge status={campaign.status} />
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <Progress value={campaign.deliveredPct} tone="green" className="flex-1" />
                  <span className="w-12 text-right text-xs font-medium text-navy-600 tabular">{campaign.deliveredPct}%</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Recent transactions" subtitle="Credit purchases for this workspace"
          action={<div className="flex gap-2">
            <Button as={Link} to="/app/buy-credits" size="sm" variant="outline" icon={Plus}>Buy credits</Button>
            <Button as={Link} to="/app/transactions" size="sm" variant="ghost" iconRight={ArrowRight} className="hidden sm:inline-flex">All transactions</Button>
          </div>} />
        <div className="nb-scroll overflow-x-auto border-t border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="text-[12.5px] text-navy-500">
                <th className="px-5 py-2.5 font-medium">Package</th>
                <th className="px-5 py-2.5 font-medium">Reference</th>
                <th className="px-5 py-2.5 font-medium">Method</th>
                <th className="px-5 py-2.5 text-right font-medium">Credits</th>
                <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                <th className="px-5 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft border-t border-line-soft">
              {recentTransactions.map((transaction) => (
                <tr key={transaction.id} className="transition hover:bg-surface-muted/50">
                  <td className="px-5 py-3 font-medium text-navy-900">{transaction.package}</td>
                  <td className="px-5 py-3 font-mono text-[12px] text-navy-500">{transaction.id}</td>
                  <td className="px-5 py-3 text-navy-600">{transaction.method}</td>
                  <td className="px-5 py-3 text-right text-navy-700 tabular">{fmtInt(transaction.units)}</td>
                  <td className="px-5 py-3 text-right font-semibold text-navy-900 tabular">{fmtGhs(transaction.amount)}</td>
                  <td className="px-5 py-3 text-right"><Badge status={transaction.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
