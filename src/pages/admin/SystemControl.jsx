import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  SlidersHorizontal, Megaphone, Wrench, ShieldCheck, Layers, Coins, Radio,
  RefreshCw, Save, Download, RotateCcw, AlertTriangle, CheckCircle2,
  ShoppingBag, Rocket, Smartphone, MailCheck, Send, Gift, Code2, ArrowRight,
  Lock, Globe, Sparkles,
} from "lucide-react";
import { cn } from "../../lib/cn";
import PageHeader from "../../components/ui/PageHeader";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Field, Input, Select, Textarea, Toggle } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import {
  DEFAULT_SYSTEM_CONFIG,
  mergeSystemConfig,
  useSystemConfig,
} from "../../lib/systemConfig.jsx";
import { fmtGhs, relTime } from "../../lib/format";

const TABS = [
  { id: "general", label: "General & Broadcast", icon: Megaphone },
  { id: "modules", label: "Modules & Kill-Switches", icon: Layers },
  { id: "auth", label: "Auth & OTP Security", icon: ShieldCheck },
  { id: "commerce", label: "Pricing & Wallet", icon: Coins },
  { id: "sms", label: "SMS & Sender Policy", icon: Radio },
  { id: "sync", label: "Sync & Tools", icon: RefreshCw },
];

const MODULE_META = [
  { key: "digital_store", label: "Digital Store", desc: "Canva Pro, streaming, AI tools & gift bundles on Personal accounts.", icon: ShoppingBag, scope: "UI + Edge" },
  { key: "smm_growth", label: "SMM Growth Studio", desc: "Social followers, likes, views & drip-feed orders.", icon: Rocket, scope: "UI + Edge" },
  { key: "refills", label: "Refill Center", desc: "Order refill submissions and batch refill status sync.", icon: RefreshCw, scope: "UI + Edge" },
  { key: "sms_numbers", label: "SMS Numbers", desc: "Foreign verification numbers with auto-retry and auto-refund.", icon: Smartphone, scope: "UI + Edge" },
  { key: "email_codes", label: "Email Codes", desc: "Disposable verification inboxes via smmlockedin.com.", icon: MailCheck, scope: "UI + Edge" },
  { key: "quick_sms", label: "Quick SMS", desc: "Single & small-batch live SMS dispatch via TxtConnect.", icon: Send, scope: "UI + Edge" },
  { key: "bulk_sms", label: "Bulk SMS Campaigns", desc: "CSV/TXT batch SMS broadcasts on Personal & Organization accounts.", icon: Layers, scope: "UI + Edge" },
  { key: "rewards", label: "Rewards & Referrals", desc: "Loyalty tiers, milestones & WhatsApp referral cards.", icon: Gift, scope: "UI" },
  { key: "api_v2", label: "Public Reseller API v2", desc: "External reseller API v2 endpoint (reseller-v2 Edge Function).", icon: Code2, scope: "Edge Function" },
];

export default function SystemControl() {
  const { config, loading, saveSystemConfig, refreshConfig } = useSystemConfig();
  const toast = useToast();
  const [tab, setTab] = useState("general");
  const [draft, setDraft] = useState(() => mergeSystemConfig(config));
  const [blockedText, setBlockedText] = useState(() => (config.sms_policy?.blocked_senders || []).join(", "));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setDraft(mergeSystemConfig(config));
      setBlockedText((config.sms_policy?.blocked_senders || []).join(", "));
    }
  }, [config, dirty]);

  const setSection = (section, patch) => {
    setDraft((prev) => ({
      ...prev,
      [section]: { ...prev[section], ...patch },
    }));
    setDirty(true);
  };

  const setRoot = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const enabledModuleCount = useMemo(
    () => MODULE_META.filter((m) => draft.modules?.[m.key] !== false).length,
    [draft.modules]
  );

  const handleSave = async () => {
    const blockedArr = blockedText
      .split(/[\n,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const next = {
      ...draft,
      sms_policy: {
        ...draft.sms_policy,
        blocked_senders: blockedArr,
        max_bulk_recipients: Math.max(1, Math.min(500, Number(draft.sms_policy?.max_bulk_recipients || 500))),
      },
      global_markup: Math.max(0, Math.min(500, Number(draft.global_markup || 0))),
      sms_rate_ghs: Math.max(0.001, Number(draft.sms_rate_ghs || 0.04)),
      low_balance_threshold: Math.max(0, Number(draft.low_balance_threshold || 0)),
      sync_every_mins: Math.max(5, Number(draft.sync_every_mins || 60)),
    };

    setSaving(true);
    try {
      const res = await saveSystemConfig(next);
      if (res?.error) throw new Error(res.error);
      setDirty(false);
      toast.success("System control settings saved and enforced live across the platform");
    } catch (e) {
      toast.error(e?.message || "Failed to save system control settings");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    const reset = mergeSystemConfig(DEFAULT_SYSTEM_CONFIG);
    setDraft(reset);
    setBlockedText(reset.sms_policy.blocked_senders.join(", "));
    setDirty(true);
    toast.info("Loaded default values — click Save & apply live to commit");
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexbridge-system-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ann = draft.announcement || {};
  const annPreviewTone =
    ann.tone === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-950"
      : ann.tone === "promo"
        ? "border-emerald-200 bg-emerald-50 text-emerald-950"
        : "border-brand-200 bg-brand-50 text-brand-950";

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Control Center"
        subtitle="Master governance for Maintenance Mode, live broadcasts, module kill-switches, auth/OTP rules, pricing, and SMS policies."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {dirty && <Badge tone="amber">Unsaved changes</Badge>}
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={() => { setDirty(false); refreshConfig(); }}>
              Sync
            </Button>
            <Button icon={Save} loading={saving} onClick={handleSave}>
              Save &amp; apply live
            </Button>
          </div>
        }
      />

      {/* Live Governance Status Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={cn("rounded-xl border p-3.5", draft.maintenance?.enabled ? "border-amber-300 bg-amber-50/70" : "border-emerald-200 bg-emerald-50/50")}>
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className={draft.maintenance?.enabled ? "text-amber-800" : "text-emerald-800"}>Platform State</span>
            {draft.maintenance?.enabled ? <Wrench size={14} className="text-amber-600" /> : <CheckCircle2 size={14} className="text-emerald-600" />}
          </div>
          <p className="mt-1 font-display text-base font-bold text-navy-900">
            {draft.maintenance?.enabled ? "Maintenance Mode" : "Live & Operational"}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-navy-600">
            <span>Active Modules</span>
            <Layers size={14} className="text-brand-600" />
          </div>
          <p className="mt-1 font-display text-base font-bold text-navy-900">
            {enabledModuleCount} / {MODULE_META.length} enabled
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-navy-600">
            <span>Auth &amp; OTP Gate</span>
            <Lock size={14} className="text-brand-600" />
          </div>
          <p className="mt-1 font-display text-base font-bold text-navy-900">
            {draft.auth?.require_phone_otp !== false ? "OTP Mandatory" : "OTP Bypassed"}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-white p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-navy-600">
            <span>Pricing Snapshot</span>
            <Coins size={14} className="text-brand-600" />
          </div>
          <p className="mt-1 font-mono text-sm font-bold text-navy-900">
            +{draft.global_markup}% · {fmtGhs(draft.sms_rate_ghs)}/SMS
          </p>
        </div>
      </div>

      {/* Horizontal Tab Rail */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-card">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-navy-600 hover:bg-surface-muted hover:text-navy-900"
              )}
            >
              <t.icon size={14} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GENERAL & BROADCAST */}
      {tab === "general" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className={cn(draft.maintenance?.enabled && "border-amber-300 ring-2 ring-amber-200/60")}>
            <CardHeader
              title="Maintenance Mode"
              subtitle="Temporarily lock customer workspaces & order APIs while keeping Admin Console open."
              action={<Badge tone={draft.maintenance?.enabled ? "amber" : "green"}>{draft.maintenance?.enabled ? "Active" : "Off"}</Badge>}
            />
            <CardBody className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-navy-900">Enable global maintenance lock</p>
                  <p className="text-xs text-navy-600">Blocks non-admin users, reseller-proxy, reseller-v2 &amp; sms-gateway.</p>
                </div>
                <Toggle
                  checked={Boolean(draft.maintenance?.enabled)}
                  onChange={(v) => setSection("maintenance", { enabled: v })}
                  label="Enable maintenance mode"
                />
              </div>
              <Field label="Maintenance headline">
                <Input
                  value={draft.maintenance?.title || ""}
                  onChange={(e) => setSection("maintenance", { title: e.target.value })}
                  placeholder="Scheduled platform maintenance"
                />
              </Field>
              <Field label="Customer notice message">
                <Textarea
                  rows={3}
                  value={draft.maintenance?.message || ""}
                  onChange={(e) => setSection("maintenance", { message: e.target.value })}
                  placeholder="Explain when service will resume…"
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Global Broadcast Banner"
              subtitle="Show a live dismissible announcement bar across customer workspaces."
              action={<Badge tone={ann.enabled ? "blue" : "gray"}>{ann.enabled ? "Live" : "Hidden"}</Badge>}
            />
            <CardBody className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-navy-900">Show broadcast banner</p>
                  <p className="text-xs text-navy-600">Renders immediately at the top of targeted customer dashboards.</p>
                </div>
                <Toggle
                  checked={Boolean(ann.enabled)}
                  onChange={(v) => setSection("announcement", { enabled: v })}
                  label="Enable announcement"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Banner tone">
                  <Select value={ann.tone || "info"} onChange={(e) => setSection("announcement", { tone: e.target.value })}>
                    <option value="info">Info (Brand teal)</option>
                    <option value="promo">Promo (Emerald)</option>
                    <option value="warning">Warning (Amber)</option>
                  </Select>
                </Field>
                <Field label="Target audience">
                  <Select value={ann.audience || "all"} onChange={(e) => setSection("announcement", { audience: e.target.value })}>
                    <option value="all">All accounts</option>
                    <option value="personal">Personal accounts only</option>
                    <option value="organization">Organization accounts only</option>
                  </Select>
                </Field>
              </div>

              <Field label="Announcement text">
                <Input
                  value={ann.message || ""}
                  onChange={(e) => setSection("announcement", { message: e.target.value })}
                  placeholder="e.g. New Digital Store drops are live! Enjoy 10% faster SMS delivery."
                />
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="CTA Button Label (optional)">
                  <Input
                    value={ann.cta_label || ""}
                    onChange={(e) => setSection("announcement", { cta_label: e.target.value })}
                    placeholder="Explore Store"
                  />
                </Field>
                <Field label="CTA Link (path or https://)">
                  <Input
                    value={ann.cta_url || ""}
                    onChange={(e) => setSection("announcement", { cta_url: e.target.value })}
                    placeholder="/app/store"
                  />
                </Field>
              </div>

              {ann.message?.trim() && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Live Preview</p>
                  <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs", annPreviewTone)}>
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Megaphone size={14} /> {ann.message}
                    </span>
                    {ann.cta_label && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 font-semibold">
                        {ann.cta_label} <ArrowRight size={11} />
                      </span>
                    )}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Platform Identity & Support Contacts" subtitle="Displayed in suspension notices, support links, and customer workspaces." />
            <CardBody className="grid gap-4 sm:grid-cols-3">
              <Field label="Brand name">
                <Input
                  value={draft.branding?.brand_name || ""}
                  onChange={(e) => setSection("branding", { brand_name: e.target.value })}
                />
              </Field>
              <Field label="Support email">
                <Input
                  type="email"
                  value={draft.branding?.support_email || ""}
                  onChange={(e) => setSection("branding", { support_email: e.target.value })}
                />
              </Field>
              <Field label="Support WhatsApp (digits with country code)">
                <Input
                  value={draft.branding?.support_whatsapp || ""}
                  onChange={(e) => setSection("branding", { support_whatsapp: e.target.value })}
                  placeholder="233240000000"
                />
              </Field>
            </CardBody>
          </Card>
        </div>
      )}

      {/* TAB 2: MODULES & KILL-SWITCHES */}
      {tab === "modules" && (
        <Card>
          <CardHeader
            title="Live Platform Modules & Kill-Switches"
            subtitle="Disable any module instantly across both customer navigation/routes and Supabase Edge Functions."
            action={
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const allOn = Object.fromEntries(MODULE_META.map((m) => [m.key, true]));
                    setSection("modules", allOn);
                  }}
                >
                  Enable all
                </Button>
              </div>
            }
          />
          <CardBody>
            <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
              {MODULE_META.map((m) => {
                const enabled = draft.modules?.[m.key] !== false;
                return (
                  <div
                    key={m.key}
                    className={cn(
                      "flex flex-col justify-between rounded-2xl border p-4 transition",
                      enabled ? "border-line bg-white" : "border-amber-200 bg-amber-50/40"
                    )}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className={cn("grid h-9 w-9 place-items-center rounded-xl", enabled ? "bg-brand-50 text-brand-700" : "bg-amber-100 text-amber-700")}>
                          <m.icon size={17} />
                        </span>
                        <Toggle
                          checked={enabled}
                          onChange={(v) => setSection("modules", { [m.key]: v })}
                          label={`Toggle ${m.label}`}
                        />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-navy-900">{m.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-navy-600">{m.desc}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-2.5 text-[11px]">
                      <Badge tone={enabled ? "green" : "amber"}>{enabled ? "Active" : "Paused"}</Badge>
                      <span className="font-mono text-navy-400">{m.scope}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {/* TAB 3: AUTH & OTP SECURITY */}
      {tab === "auth" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Registration & Portal Access" subtitle="Control which sign-up portals and OAuth providers are open." />
            <div className="divide-y divide-[#f6f1ea]">
              {[
                ["allow_personal_signup", "Allow Personal Account signups", "New users can register on /register/personal."],
                ["allow_org_signup", "Allow Organization Account signups", "New businesses can register on /register/organization."],
                ["allow_google_oauth", "Allow Google OAuth Sign-In", "Show 'Continue with Google' on Personal & Organization portals."],
                ["require_phone_otp", "Mandatory Phone OTP Verification", "Require 6-digit TxtConnect SMS verification for all non-admin accounts (including Google)."],
              ].map(([k, title, desc]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-sm font-medium text-navy-900">{title}</p>
                    <p className="text-xs text-navy-600">{desc}</p>
                  </div>
                  <Toggle
                    checked={draft.auth?.[k] !== false}
                    onChange={(v) => setSection("auth", { [k]: v })}
                    label={title}
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="TxtConnect Phone OTP Parameters" subtitle="Enforced live inside the phone-otp Edge Function." />
            <CardBody className="space-y-4">
              {draft.auth?.require_phone_otp === false && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>Phone OTP verification is currently bypassed. New accounts enter their dashboard immediately without SMS verification.</span>
                </div>
              )}
              <Field label="OTP SMS Sender ID" hint="2–11 alphanumeric characters sent via TxtConnect.">
                <Input
                  maxLength={11}
                  className="font-mono"
                  value={draft.auth?.otp_sender_id || "NexBridge"}
                  onChange={(e) => setSection("auth", { otp_sender_id: e.target.value })}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Resend cooldown (seconds)" hint="Min 15s, max 300s.">
                  <Input
                    type="number"
                    min="15"
                    max="300"
                    value={draft.auth?.otp_cooldown_seconds ?? 60}
                    onChange={(e) => setSection("auth", { otp_cooldown_seconds: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Max OTP sends / hour" hint="Per-user rate limit (1–20).">
                  <Input
                    type="number"
                    min="1"
                    max="20"
                    value={draft.auth?.otp_max_per_hour ?? 5}
                    onChange={(e) => setSection("auth", { otp_max_per_hour: Number(e.target.value) })}
                  />
                </Field>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* TAB 4: PRICING & WALLET */}
      {tab === "commerce" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Margins & Gateway Rates" subtitle="Stored directly in reseller_settings and applied live across all orders." />
            <CardBody className="space-y-4">
              <Field label="Global Reseller Markup (%)" hint="Applied to SMM Growth, SMS Numbers, and Email Codes (unless category override is set).">
                <Input
                  type="number"
                  min="0"
                  max="500"
                  step="0.5"
                  value={draft.global_markup}
                  onChange={(e) => setRoot({ global_markup: e.target.value })}
                />
              </Field>
              <Field label="Digital Store Target Markup (%)" hint="Reference margin for Digital Store packages.">
                <Input
                  type="number"
                  min="0"
                  max="500"
                  step="0.5"
                  value={draft.commerce?.digital_store_markup ?? 25}
                  onChange={(e) => setSection("commerce", { digital_store_markup: Number(e.target.value) })}
                />
              </Field>
              <Field label="Outbound SMS Rate per Segment (GHS)" hint="Billed per 160-char GSM / 70-char Unicode segment in sms-gateway.">
                <Input
                  type="number"
                  min="0.001"
                  step="0.005"
                  value={draft.sms_rate_ghs}
                  onChange={(e) => setRoot({ sms_rate_ghs: e.target.value })}
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Wallet Guardrails & Onboarding Incentives" subtitle="Liquidity alerts and automatic welcome credits." />
            <CardBody className="space-y-4">
              <Field label="Welcome Bonus on Phone Verification (GHS)" hint="Set to 0 to disable. Credited once automatically when a user verifies their phone via OTP.">
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={draft.commerce?.welcome_bonus_ghs ?? 0}
                  onChange={(e) => setSection("commerce", { welcome_bonus_ghs: Number(e.target.value) })}
                />
              </Field>
              <Field label="Minimum Wallet Top-Up (GHS)">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={draft.commerce?.min_topup_ghs ?? 10}
                  onChange={(e) => setSection("commerce", { min_topup_ghs: Number(e.target.value) })}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Low smmlockedin Alert (GHS)">
                  <Input
                    type="number"
                    min="0"
                    step="50"
                    value={draft.low_balance_threshold}
                    onChange={(e) => setRoot({ low_balance_threshold: e.target.value })}
                  />
                </Field>
                <Field label="Low TxtConnect Alert (SMS units)">
                  <Input
                    type="number"
                    min="0"
                    step="25"
                    value={draft.commerce?.low_txtconnect_units ?? 100}
                    onChange={(e) => setSection("commerce", { low_txtconnect_units: Number(e.target.value) })}
                  />
                </Field>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* TAB 5: SMS & SENDER POLICY */}
      {tab === "sms" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Sender ID Governance" subtitle="Controls how Personal & Organization accounts register and use Sender IDs." />
            <CardBody className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-navy-900">Auto-approve new Sender IDs</p>
                  <p className="text-xs text-navy-600">When OFF, new Sender IDs enter Pending Review in /admin/senders.</p>
                </div>
                <Toggle
                  checked={draft.sms_policy?.auto_approve_senders !== false}
                  onChange={(v) => setSection("sms_policy", { auto_approve_senders: v })}
                  label="Auto-approve sender IDs"
                />
              </div>
              <Field label="Default fallback Sender ID" hint="Used when no custom sender is selected (2–11 chars).">
                <Input
                  maxLength={11}
                  className="font-mono"
                  value={draft.sms_policy?.default_sender_id || "NexBridge"}
                  onChange={(e) => setSection("sms_policy", { default_sender_id: e.target.value })}
                />
              </Field>
              <Field label="Max recipients per Bulk SMS API batch" hint="Enforced server-side in sms-gateway (1–500).">
                <Input
                  type="number"
                  min="1"
                  max="500"
                  value={draft.sms_policy?.max_bulk_recipients ?? 500}
                  onChange={(e) => setSection("sms_policy", { max_bulk_recipients: Number(e.target.value) })}
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Blocked Sender ID Keywords"
              subtitle="Prevent impersonation of banks, telcos, mobile money, or system admins."
              action={<Button as={Link} to="/admin/senders" size="sm" variant="outline">Moderate Senders</Button>}
            />
            <CardBody className="space-y-4">
              <Field label="Restricted keywords (comma-separated)" hint="Any non-admin SMS or Sender ID registration containing these terms is blocked server-side.">
                <Textarea
                  rows={4}
                  className="font-mono text-xs uppercase"
                  value={blockedText}
                  onChange={(e) => { setBlockedText(e.target.value); setDirty(true); }}
                  placeholder="BANK, MOMO, MTNMOMO, ADMIN, POLICE"
                />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                {blockedText.split(/[\n,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean).map((kw) => (
                  <Badge key={kw} tone="red">{kw}</Badge>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* TAB 6: SYNC & TOOLS */}
      {tab === "sync" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Upstream Catalog Auto-Sync" subtitle="Schedule refreshes for smmlockedin.com services and rates." />
            <div className="divide-y divide-[#f6f1ea]">
              <div className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-navy-900">Auto-sync provider catalog</p>
                  <p className="text-xs text-navy-600">Keep service rates and availability synchronized automatically.</p>
                </div>
                <Toggle checked={Boolean(draft.auto_sync)} onChange={(v) => setRoot({ auto_sync: v })} label="Auto-sync catalog" />
              </div>
              <div className="px-5 py-4">
                <Field label="Sync interval">
                  <Select value={draft.sync_every_mins} disabled={!draft.auto_sync} onChange={(e) => setRoot({ sync_every_mins: Number(e.target.value) })}>
                    {[[15, "Every 15 minutes"], [60, "Every hour"], [360, "Every 6 hours"], [1440, "Daily"]].map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Config Backup & Quick Admin Jumps" subtitle={draft.updated_at ? `Last saved ${relTime(draft.updated_at)}` : "Live Postgres config"} />
            <CardBody className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" icon={Download} onClick={exportJson}>Export config JSON</Button>
                <Button variant="outline" size="sm" icon={RotateCcw} onClick={handleResetDefaults}>Reset to defaults</Button>
              </div>
              <div className="grid gap-2 pt-2 sm:grid-cols-2">
                <Button as={Link} to="/admin/provider" variant="subtle" size="sm" iconRight={ArrowRight}>Provider &amp; Secrets</Button>
                <Button as={Link} to="/admin/services" variant="subtle" size="sm" iconRight={ArrowRight}>Services &amp; Markup</Button>
                <Button as={Link} to="/admin/senders" variant="subtle" size="sm" iconRight={ArrowRight}>Sender Moderation</Button>
                <Button as={Link} to="/admin/audit" variant="subtle" size="sm" iconRight={ArrowRight}>Admin Audit Logs</Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
