import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Send, ShieldCheck, Code2, Users2, Check, Building2, Hospital, GraduationCap,
  Landmark, ShoppingBag, CircleDollarSign, CalendarClock, Webhook, FileText, KeyRound, Menu, X, Sun, Moon,
} from "lucide-react";
import { Logo } from "../../brand/Logo";
import BootSplash, { useEntrySplash } from "../../components/BootSplash";
import DeltaFlow from "../../components/DeltaFlow";
import Button from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import { useTheme } from "../../lib/theme.jsx";
import { PACKAGES } from "../../data/mock";
import { fmtGhs, fmtInt } from "../../lib/format";

const NAVIGATION_LINKS = [
  { label: "Product", href: "/#product" },
  { label: "Developers", href: "/#developers" },
  { label: "Industries", href: "/#industries" },
  { label: "Pricing", to: "/pricing" },
];

function TopBar({ onNight = false }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  return (
    <header className={cn("sticky top-0 z-30 border-b backdrop-blur-md",
      onNight ? "on-night border-white/[0.08] bg-night/85" : "border-line bg-white/85")}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" aria-label="Nexbridge Connect home"><Logo invert={onNight} /></Link>
        <nav className={cn("hidden items-center gap-8 text-[14px] font-medium md:flex", onNight ? "text-white/70" : "text-navy-600")} aria-label="Primary">
          {NAVIGATION_LINKS.map((link) => link.to
            ? <Link key={link.label} to={link.to} className={onNight ? "transition hover:text-white" : "transition hover:text-navy-900"}>{link.label}</Link>
            : <a key={link.label} href={link.href} className={onNight ? "transition hover:text-white" : "transition hover:text-navy-900"}>{link.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className={cn("grid h-9 w-9 place-items-center rounded-lg transition", onNight ? "text-white/75 hover:bg-white/10 hover:text-white" : "text-navy-600 hover:bg-navy-50 hover:text-navy-900")}
          >
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <Link to="/login" className={cn("hidden px-3 text-[14px] font-medium transition sm:inline", onNight ? "text-white/80 hover:text-white" : "text-navy-700 hover:text-navy-900")}>Sign in</Link>
          <Button as={Link} to="/register" size="sm" variant={onNight ? "gold" : "primary"}>Start sending</Button>
          <button onClick={() => setIsMobileMenuOpen((open) => !open)} aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"} aria-expanded={isMobileMenuOpen}
            className={cn("rounded-lg p-2 md:hidden", onNight ? "text-white" : "text-navy-800")}>
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {isMobileMenuOpen && (
        <nav className={cn("border-t px-5 py-3 md:hidden", onNight ? "border-white/10" : "border-line")} aria-label="Mobile">
          {NAVIGATION_LINKS.map((link) => {
            const linkClass = cn("block rounded-lg px-2 py-2.5 text-[15px] font-medium", onNight ? "text-white/80" : "text-navy-700");
            return link.to
              ? <Link key={link.label} to={link.to} className={linkClass} onClick={() => setIsMobileMenuOpen(false)}>{link.label}</Link>
              : <a key={link.label} href={link.href} className={linkClass} onClick={() => setIsMobileMenuOpen(false)}>{link.label}</a>;
          })}
          <Link to="/login" className={cn("block rounded-lg px-2 py-2.5 text-[15px] font-medium", onNight ? "text-white/80" : "text-navy-700")}>Sign in</Link>
        </nav>
      )}
    </header>
  );
}

function BrowserFrame({ url = "app.nexbridge.tech", className, children }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-line bg-white shadow-pop", className)}>
      <div className="flex items-center gap-2 border-b border-line bg-surface-muted px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-navy-200" />
        <span className="h-2.5 w-2.5 rounded-full bg-navy-200" />
        <span className="h-2.5 w-2.5 rounded-full bg-navy-200" />
        <div className="ml-3 flex-1 truncate rounded-md bg-white px-3 py-1 font-mono text-[11px] text-navy-500 ring-1 ring-line">{url}</div>
      </div>
      {children}
    </div>
  );
}

// A faithful, compact rendering of the real dashboard for the hero.
function ProductPreview() {
  const previewRows = [
    ["+233 24 118 2204", "HRZ-OTP", "Your verification code is 482913", "Delivered"],
    ["+233 20 554 9031", "HORIZON", "Order HR-4471 has shipped", "Delivered"],
    ["+233 27 740 1180", "HRZ-PROMO", "Weekend sale: 30% off in store", "Sending"],
    ["+233 55 019 3342", "HORIZON", "Your receipt for GHS 214.00", "Delivered"],
  ];
  const previewFigures = [["Delivery rate", "94.2%"], ["In transit", "40,000"], ["Credits", "48,250"]];
  return (
    <BrowserFrame className="mx-auto w-full max-w-5xl">
      <div className="grid grid-cols-[180px_1fr] max-md:grid-cols-1">
        <div className="hidden bg-night p-4 md:block">
          <Logo invert compact />
          <div className="mt-6 space-y-1">
            {["Dashboard", "Quick SMS", "Campaigns", "Contacts", "Delivery reports", "Developers"].map((label, index) => (
              <div key={label} className={cn("rounded-md px-2.5 py-1.5 text-[12px] font-medium", index === 0 ? "bg-white/[0.08] text-white" : "text-white/50")}>{label}</div>
            ))}
          </div>
        </div>
        <div className="bg-surface-muted p-4 sm:p-5">
          <div className="nb-night overflow-hidden rounded-xl text-white">
            <div className="grid sm:grid-cols-2">
              <div className="p-5">
                <p className="font-display text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl">1,214,880 messages reached people today.</p>
                <div className="mt-4 flex gap-6">
                  {previewFigures.map(([label, value]) => (
                    <div key={label}><p className="font-display text-[15px] font-semibold tabular">{value}</p><p className="text-[11px] text-white/50">{label}</p></div>
                  ))}
                </div>
              </div>
              <div className="relative hidden min-h-[150px] sm:block"><DeltaFlow idPrefix="preview" labels={false} className="absolute inset-0 h-full w-full p-2" /></div>
            </div>
          </div>
          <div className="mt-4 overflow-hidden rounded-xl border border-line bg-white">
            {previewRows.map(([recipient, sender, body, status]) => (
              <div key={recipient} className="flex items-center gap-3 border-b border-line-soft px-4 py-2.5 last:border-0">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-navy-50 font-mono text-[10px] text-navy-600">{sender.slice(0, 2)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-navy-900">{recipient} <span className="ml-1 font-mono text-[10.5px] font-normal text-navy-400">{sender}</span></p>
                  <p className="truncate text-[11.5px] text-navy-500">{body}</p>
                </div>
                <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
                  status === "Delivered" ? "bg-emerald-50 text-emerald-800 ring-emerald-200/70" : "bg-amber-50 text-amber-800 ring-amber-200/70")}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", status === "Delivered" ? "bg-emerald-500" : "bg-amber-500")} />{status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

function ComposePanel() {
  return (
    <BrowserFrame url="app.nexbridge.tech/quick-sms" className="w-full max-w-md">
      <div className="space-y-4 p-5">
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-navy-700">Sender ID</p>
          <div className="flex h-9 items-center justify-between rounded-lg border border-line-strong px-3 text-sm text-navy-900">HORIZON <span className="text-navy-400">▾</span></div>
        </div>
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-navy-700">Message</p>
          <div className="rounded-lg border border-brand-500 p-3 text-sm leading-relaxed text-navy-800 ring-[3px] ring-brand-500/15">Hi Ama, your order #HR-4471 has shipped and arrives in 2–3 days.</div>
          <div className="mt-2 flex gap-4 text-[11.5px] text-navy-500"><span>62 characters</span><span>1 segment</span><span>GSM-7</span></div>
        </div>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <div><p className="text-sm font-semibold text-navy-900 tabular">18,420 recipients</p><p className="text-[11.5px] text-navy-500">Costs 18,420 credits</p></div>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-[13px] font-semibold text-white"><Send size={14} /> Send now</span>
        </div>
      </div>
    </BrowserFrame>
  );
}

function DeliveryPanel() {
  const senderRates = [["HRZ-OTP", 98.4], ["HORIZON", 95.1], ["HRZ-PROMO", 88.6]];
  return (
    <BrowserFrame url="app.nexbridge.tech/reports" className="w-full max-w-md">
      <div className="p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="font-display text-[34px] font-semibold leading-none tracking-[-0.03em] text-navy-900 tabular">94.2%</p>
            <p className="mt-1.5 text-[12px] text-navy-500">Average delivery, last 30 days</p>
          </div>
          <span className="rounded-md bg-emerald-50 px-2 py-1 text-[12px] font-semibold text-emerald-700">+1.8 pts</span>
        </div>
        <div className="mt-6 space-y-3.5">
          {senderRates.map(([senderName, deliveryPercent]) => (
            <div key={senderName}>
              <div className="mb-1.5 flex justify-between text-[12px]"><span className="font-mono text-navy-700">{senderName}</span><span className="font-medium text-navy-900 tabular">{deliveryPercent}%</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-navy-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${deliveryPercent}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

const CAPABILITIES = [
  { icon: ShieldCheck, title: "Sender ID management", text: "Register branded sender IDs and follow each one through approval." },
  { icon: CalendarClock, title: "Scheduled campaigns", text: "Queue a send for the right hour and let it run on its own." },
  { icon: Users2, title: "Contacts and groups", text: "Import from CSV or Excel and target the audience that matters." },
  { icon: Webhook, title: "Delivery webhooks", text: "Receive a callback the moment each message is delivered or fails." },
  { icon: FileText, title: "Reusable templates", text: "Save approved wording with variables like {name} and {amount}." },
  { icon: KeyRound, title: "Scoped API keys", text: "Issue separate live and test keys and revoke them in one click." },
];

const INDUSTRIES = [
  { icon: ShoppingBag, label: "Retail" }, { icon: CircleDollarSign, label: "Banking and fintech" },
  { icon: Hospital, label: "Healthcare" }, { icon: GraduationCap, label: "Education" },
  { icon: Landmark, label: "Government" }, { icon: Building2, label: "Enterprise" },
];

const PROOF_FIGURES = [
  { value: "3", label: "Networks behind one API", detail: "MTN, Telecel and AirtelTigo" },
  { value: "94%+", label: "Average delivery rate", detail: "Measured across every route" },
  { value: "1–3 days", label: "Sender ID approval", detail: "With status you can follow" },
  { value: fmtGhs(PACKAGES[3].perSms), label: "Per SMS at volume", detail: "No setup or monthly fees" },
];

const CODE_SAMPLES = {
  cURL: `curl https://api.nexbridge.tech/v1/sms/send \\
  -H "Authorization: Bearer nxb_live_…" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "+233201234567",
    "from": "HORIZON",
    "message": "Your OTP is 482913"
  }'`,
  JavaScript: `import { Nexbridge } from "@nexbridge/connect";

const nexbridge = new Nexbridge(process.env.NEXBRIDGE_KEY);

const message = await nexbridge.sms.send({
  to: "+233201234567",
  from: "HORIZON",
  message: "Your OTP is 482913",
});

console.log(message.status); // "queued"`,
  Python: `from nexbridge import Nexbridge

nexbridge = Nexbridge(api_key=os.environ["NEXBRIDGE_KEY"])

message = nexbridge.sms.send(
    to="+233201234567",
    sender="HORIZON",
    message="Your OTP is 482913",
)

print(message.status)  # "queued"`,
};

function CodeShowcase() {
  const [selectedLanguage, setSelectedLanguage] = useState("cURL");
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#04140f] shadow-pop">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-2">
        <div className="flex" role="tablist" aria-label="Code language">
          {Object.keys(CODE_SAMPLES).map((language) => (
            <button key={language} role="tab" aria-selected={selectedLanguage === language} onClick={() => setSelectedLanguage(language)}
              className={cn("relative px-3.5 py-3 font-mono text-[12px] transition",
                selectedLanguage === language ? "text-white" : "text-white/45 hover:text-white/75")}>
              {language}
              {selectedLanguage === language && <span className="absolute inset-x-3 bottom-0 h-px bg-gold-400" />}
            </button>
          ))}
        </div>
        <span className="mr-3 hidden items-center gap-1.5 font-mono text-[11px] text-emerald-300/80 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> 201 Created
        </span>
      </div>
      <pre className="nb-scroll-night min-h-[264px] overflow-x-auto p-5 font-mono text-[12.5px] leading-[1.75] text-white/85"><code>{CODE_SAMPLES[selectedLanguage]}</code></pre>
    </div>
  );
}

function FeatureRow({ kicker, title, text, points, visual, reverse }) {
  return (
    <div className={cn("grid items-center gap-12 lg:grid-cols-2 lg:gap-20", reverse && "lg:[&>*:first-child]:order-2")}>
      <div>
        <p className="text-[14px] font-semibold text-brand-700">{kicker}</p>
        <h3 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] tracking-display text-navy-900 sm:text-[40px]">{title}</h3>
        <p className="mt-4 max-w-md text-[16px] leading-relaxed text-navy-600">{text}</p>
        <ul className="mt-7 space-y-3 border-t border-line pt-6">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-3 text-[15px] text-navy-800">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700"><Check size={12} strokeWidth={3} /></span>
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex justify-center rounded-3xl bg-surface-muted p-6 sm:p-10">{visual}</div>
    </div>
  );
}

function Footer() {
  const footerColumns = [
    { heading: "Product", links: [["Quick SMS", "/register"], ["Bulk campaigns", "/register"], ["Sender IDs", "/register"], ["Pricing", "/pricing"]] },
    { heading: "Developers", links: [["API overview", "/login"], ["Documentation", "/login"], ["API keys", "/login"], ["Webhooks", "/login"]] },
    { heading: "Company", links: [["Pricing", "/pricing"], ["Sign in", "/login"], ["Create account", "/register"], ["Support", "mailto:support@nexbridge.tech"]] },
  ];
  return (
    <footer className="on-night bg-night text-white/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo invert tagline />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/50">Enterprise messaging that reaches customers across MTN, Telecel and AirtelTigo in Ghana.</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-[12px] text-white/60">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> All systems operational
          </p>
        </div>
        {footerColumns.map((column) => (
          <div key={column.heading}>
            <p className="text-sm font-semibold text-white">{column.heading}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {column.links.map(([label, destination]) => (
                <li key={label}>
                  {destination.startsWith("mailto")
                    ? <a href={destination} className="transition hover:text-white">{label}</a>
                    : <Link to={destination} className="transition hover:text-white">{label}</Link>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/[0.08]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-[12.5px] text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <p>Copyright &copy; 2026 Nexbridge Technology. All rights reserved.</p>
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
      <div className="on-night nb-night relative">
        <TopBar onNight />
        <section className="relative mx-auto max-w-6xl px-5 pb-40 pt-16 sm:pt-24 lg:pb-56">
          <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
            <div className="nb-rise">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 text-[13px] text-white/70">
                <span className="rounded-full bg-gold-400 px-2 py-0.5 text-[11.5px] font-semibold text-night">New</span>
                Delivery webhooks are live for every route
              </p>
              <h1 className="mt-7 font-display text-[44px] font-semibold leading-[0.98] tracking-tightest text-white sm:text-[64px] lg:text-[76px]">
                Every message. Every network. Delivered.
              </h1>
              <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-white/65">
                Nexbridge Connect is the SMS platform Ghanaian businesses, banks, hospitals and developers rely on
                for one-time codes, alerts and campaigns across MTN, Telecel and AirtelTigo.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button as={Link} to="/register" size="lg" variant="gold" iconRight={ArrowRight}>Create free account</Button>
                <Button as={Link} to="/pricing" size="lg" variant="night">See pricing</Button>
              </div>
              <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-white/55">
                {["No setup fees", "Pay only for what you send", "Live in minutes"].map((reassurance) => (
                  <li key={reassurance} className="inline-flex items-center gap-2"><Check size={15} className="text-gold-300" /> {reassurance}</li>
                ))}
              </ul>
            </div>
            <div className="relative hidden aspect-[540/340] lg:block">
              <DeltaFlow idPrefix="landing" className="absolute inset-0 h-full w-full" />
            </div>
          </div>
        </section>
      </div>

      <section className="relative z-10 mx-auto -mt-28 max-w-6xl px-5 lg:-mt-40">
        <ProductPreview />
      </section>

      <section id="industries" className="mx-auto max-w-6xl px-5 pb-6 pt-16">
        <p className="text-center text-[14px] text-navy-500">Built for the teams that keep Ghana informed</p>
        <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
          {INDUSTRIES.map((industry) => (
            <li key={industry.label} className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-navy-400">
              <industry.icon size={19} strokeWidth={1.8} /> {industry.label}
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <dl className="grid grid-cols-2 border-y border-line lg:grid-cols-4">
          {PROOF_FIGURES.map((figure, index) => (
            <div key={figure.label} className={cn("px-2 py-9 sm:px-6", index > 0 && "lg:border-l lg:border-line", index % 2 === 1 && "border-l border-line", index > 1 && "border-t border-line lg:border-t-0")}>
              <dd className="font-display text-[34px] font-semibold leading-none tracking-display text-navy-900 sm:text-[44px]">{figure.value}</dd>
              <dt className="mt-3 text-[14px] font-semibold text-navy-800">{figure.label}</dt>
              <p className="mt-0.5 text-[13px] text-navy-500">{figure.detail}</p>
            </div>
          ))}
        </dl>
      </section>

      <section id="product" className="mx-auto max-w-6xl space-y-28 px-5 pb-28 pt-4">
        <FeatureRow
          kicker="Messaging"
          title="Send to one person or a million."
          text="Write a quick message or build a personalised campaign for your contact groups. You see the character count, segments and credit cost before anything leaves."
          points={["Quick SMS and multi-step bulk campaigns", "Personalisation variables and saved templates", "Accurate GSM-7 and Unicode segment counting"]}
          visual={<ComposePanel />}
        />
        <FeatureRow
          reverse
          kicker="Analytics"
          title="Know exactly what landed."
          text="Follow delivery by sender ID, campaign and network as it happens. Export the report or have it emailed to your team every Monday."
          points={["Delivered, failed and in-transit breakdowns", "Per-campaign and per-sender performance", "CSV exports and scheduled email reports"]}
          visual={<DeliveryPanel />}
        />
      </section>

      <section className="border-y border-line bg-surface-muted">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="max-w-2xl">
            <h2 className="font-display text-[34px] font-semibold leading-[1.08] tracking-display text-navy-900 sm:text-[42px]">One workspace for the whole team.</h2>
            <p className="mt-4 text-[16px] text-navy-600">Sending, contacts, sender IDs, billing and reporting, with roles for everyone who touches them.</p>
          </div>
          <div className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((capability) => (
              <div key={capability.title} className="border-t border-line-strong pt-6">
                <capability.icon size={20} strokeWidth={1.8} className="text-brand-600" />
                <h3 className="mt-4 font-sans text-[16px] font-semibold tracking-[-0.01em] text-navy-900">{capability.title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-navy-600">{capability.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="developers" className="on-night nb-night">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-28 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-[14px] font-semibold text-gold-300">Developer center</p>
            <h2 className="mt-3 font-display text-[34px] font-semibold leading-[1.08] tracking-display text-white sm:text-[42px]">Your first message is one request away.</h2>
            <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/60">Authenticate with an API key and send. Manage keys, inspect every request and configure webhooks from the dashboard.</p>
            <ul className="mt-8 space-y-3.5">
              {["REST API with predictable JSON responses", "Separate live and test keys", "Delivery webhooks and full request logs", "Examples in cURL, JavaScript, PHP and Python"].map((point) => (
                <li key={point} className="flex items-center gap-3 text-[15px] text-white/80"><Check size={16} className="text-gold-300" /> {point}</li>
              ))}
            </ul>
            <Button as={Link} to="/register" variant="night" size="lg" className="mt-10" icon={Code2}>Get an API key</Button>
          </div>
          <CodeShowcase />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="relative overflow-hidden rounded-3xl bg-brand-600 px-8 py-16 text-white sm:px-14 sm:py-20">
          <div className="pointer-events-none absolute -right-4 top-0 hidden h-full w-[52%] opacity-40 md:block">
            <DeltaFlow idPrefix="cta" labels={false} className="h-full w-full" />
          </div>
          <div className="relative max-w-xl">
            <h2 className="font-display text-[36px] font-semibold leading-[1.05] tracking-display sm:text-[48px]">Start sending today.</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-white/75">Create an account and send your first message in minutes. Credits start at {fmtGhs(PACKAGES[0].price)} for {fmtInt(PACKAGES[0].units)} SMS.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button as={Link} to="/register" size="lg" variant="gold" iconRight={ArrowRight}>Create free account</Button>
              <Button as={Link} to="/pricing" size="lg" variant="night" className="on-night">Compare packages</Button>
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
      <div className="on-night nb-night">
        <TopBar onNight />
        <section className="mx-auto max-w-6xl px-5 pb-40 pt-20 text-center">
          <h1 className="mx-auto max-w-3xl font-display text-[40px] font-semibold leading-[1.02] tracking-tightest text-white sm:text-[60px]">Pay for the messages you send. Nothing else.</h1>
          <p className="mx-auto mt-5 max-w-lg text-[17px] text-white/60">Buy SMS credits that match your volume. No monthly lock-in and no setup fees.</p>
        </section>
      </div>
      <section className="mx-auto -mt-24 max-w-6xl px-5 pb-20">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {PACKAGES.map((pricingPackage) => (
            <div key={pricingPackage.name}
              className={cn("relative flex flex-col rounded-2xl border bg-white p-6 shadow-lift",
                pricingPackage.popular ? "border-brand-600 ring-1 ring-brand-600" : "border-line")}>
              <div className="flex items-center justify-between">
                <h3 className="font-sans text-[16px] font-semibold text-navy-900">{pricingPackage.name}</h3>
                {pricingPackage.popular && <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11.5px] font-semibold text-white">Most popular</span>}
              </div>
              <p className="mt-5 font-display text-[34px] font-semibold leading-none tracking-display text-navy-900 tabular">{fmtGhs(pricingPackage.price)}</p>
              <p className="mt-2 text-[13.5px] text-navy-500"><span className="tabular">{fmtInt(pricingPackage.units)}</span> SMS at {fmtGhs(pricingPackage.perSms)} each</p>
              <ul className="mt-6 flex-1 space-y-2.5 border-t border-line pt-6">
                {pricingPackage.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-[14px] text-navy-700"><Check size={16} className="mt-0.5 shrink-0 text-brand-600" /> {feature}</li>
                ))}
              </ul>
              <Button as={Link} to="/register" className="mt-7 w-full" variant={pricingPackage.popular ? "primary" : "outline"}>Choose {pricingPackage.name}</Button>
            </div>
          ))}
        </div>
        <p className="mt-10 text-center text-[13px] text-navy-500">Prices are illustrative for this demo environment.</p>
      </section>
      <Footer />
    </div>
  );
}

export function NotFound() {
  return (
    <div className="on-night nb-night grid min-h-screen place-items-center px-5 text-center text-white">
      <div>
        <Logo invert className="mx-auto" />
        <p className="mt-12 font-display text-[96px] font-semibold leading-none tracking-tightest">404</p>
        <p className="mt-4 text-[17px] text-white/60">This page didn&apos;t reach its destination.</p>
        <Button as={Link} to="/" variant="gold" className="mt-8" iconRight={ArrowRight}>Back to home</Button>
      </div>
    </div>
  );
}
