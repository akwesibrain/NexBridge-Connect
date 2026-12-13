import { useEffect, useState } from "react";
import {
  Users2, Plus, Trash2, ShieldCheck, Smartphone, Mail, KeyRound, LogOut, Monitor, Camera, Copy, Eye, EyeOff,
  Sun, Moon, Laptop, RotateCcw, Check, SlidersHorizontal,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import SettingsSection from "../../components/ui/SettingsSection";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Field, Input, PasswordInput, Select, Toggle } from "../../components/ui/Field";
import Modal from "../../components/ui/Modal";
import DataTable from "../../components/ui/DataTable";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useTheme, ACCENT_OPTIONS, START_PAGE_OPTIONS } from "../../lib/theme.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { fmtDate, relTime } from "../../lib/format";
import { ORG, TEAM } from "../../data/mock";

const LIVE_V2_URL = `${import.meta.env.VITE_SUPABASE_URL || "https://api.nexbridge.tech"}/functions/v1/reseller-v2`;

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSecretKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `nxb_live_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

const INDUSTRY_OPTIONS = ["Retail", "Finance", "Healthcare", "Education", "Government", "Technology"];
const COUNTRY_OPTIONS = ["Ghana", "Nigeria", "Kenya", "South Africa"];
const TEAM_ROLE_OPTIONS = ["Administrator", "Campaign Manager", "Analyst (read-only)", "Billing"];

function initialsFromName(fullName) {
  return fullName.split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase();
}

function SaveButton({ onSave, loading }) {
  return <Button size="sm" loading={loading} onClick={onSave}>Save changes</Button>;
}

export function Profile() {
  const toast = useToast();
  const { user, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.full_name || user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    role: user?.role === "admin" ? "Administrator" : "Account Owner",
  });
  const updateProfileField = (fieldName) => (event) => setProfileForm((current) => ({ ...current, [fieldName]: event.target.value }));
  const saveProfile = async () => {
    setSaving(true);
    const res = await updateProfile({
      full_name: profileForm.name.trim(),
      phone: profileForm.phone.trim(),
    });
    setSaving(false);
    if (res?.error) return toast.error(res.error);
    toast.success("Profile saved to your account");
  };
  return (
    <>
      <PageHeader title="Profile" subtitle="Your personal details and how colleagues see you." />
      <SettingsSection title="Photo" description="Shown next to your name in the team list and activity log.">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-night font-display text-xl font-semibold text-gold-300">{user?.initials || "NB"}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-navy-900">{profileForm.name || "Account"}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-navy-500">{profileForm.role}<Badge tone="green">Verified</Badge></p>
          </div>
          <Button variant="outline" size="sm" icon={Camera} className="max-sm:w-full" onClick={() => toast.info("Photo upload coming soon")}>Change photo</Button>
        </div>
      </SettingsSection>
      <SettingsSection title="Personal information" description="We use your email for sign-in and account notices."
        footer={<SaveButton loading={saving} onSave={saveProfile} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><Input value={profileForm.name} onChange={updateProfileField("name")} /></Field>
          <Field label="Role" hint="Set by your workspace administrator."><Input value={profileForm.role} onChange={updateProfileField("role")} disabled /></Field>
          <Field label="Email" hint="Managed by your sign-in provider."><Input type="email" value={profileForm.email} disabled /></Field>
          <Field label="Phone"><Input value={profileForm.phone} onChange={updateProfileField("phone")} /></Field>
        </div>
      </SettingsSection>
      <ProfileApiKeys user={user} />
    </>
  );
}

function ProfileApiKeys({ user }) {
  const toast = useToast();
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdSecret, setCreatedSecret] = useState(null);
  const [reveal, setReveal] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setLoading(false);
      return;
    }
    let alive = true;
    supabase
      .from("api_keys")
      .select("id, name, masked, status, scope, created_at, last_used_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!alive) return;
        setKeys(data || []);
        setLoading(false);
      });
    return () => { alive = false; };
  }, [user?.id]);

  const handleGenerate = async () => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      return toast.error("Sign in to generate a live API key.");
    }
    const label = name.trim() || `API Key ${keys.length + 1}`;
    setCreating(true);
    try {
      const secret = generateSecretKey();
      const masked = `nxb_live_••••••••••••${secret.slice(-4)}`;
      const key_hash = await sha256Hex(secret);
      const { data, error } = await supabase
        .from("api_keys")
        .insert({
          user_id: user.id,
          name: label,
          prefix: "nxb_live_",
          key_hash,
          masked,
          status: "active",
          scope: "Full access",
        })
        .select("id, name, masked, status, scope, created_at, last_used_at")
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setKeys((prev) => [data, ...prev]);
      setCreatedSecret(secret);
      setReveal(true);
      setName("");
      toast.success("API key generated");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (k) => {
    if (!supabase) return;
    const { error } = await supabase.from("api_keys").update({ status: "revoked" }).eq("id", k.id);
    if (error) return toast.error(error.message);
    setKeys((prev) => prev.map((x) => (x.id === k.id ? { ...x, status: "revoked" } : x)));
    toast.success("API key revoked");
  };

  return (
    <SettingsSection
      title="API keys"
      description="Generate secret keys to integrate with the live Reseller API v2 endpoint."
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="New key label">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Production server" />
            </Field>
          </div>
          <Button icon={KeyRound} onClick={handleGenerate} loading={creating} className="shrink-0">
            Generate API key
          </Button>
        </div>

        {createdSecret && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-brand-900">
              Copy your new secret key now — only its SHA-256 hash is stored, so it won&apos;t be shown again.
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2">
              <code className="flex-1 break-all font-mono text-xs text-navy-900">
                {reveal ? createdSecret : createdSecret.replace(/.(?=.{4})/g, "•")}
              </code>
              <button type="button" aria-label="Toggle visibility" onClick={() => setReveal((r) => !r)} className="text-navy-500 hover:text-navy-800">
                {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              <button type="button" aria-label="Copy key" onClick={() => { navigator.clipboard?.writeText(createdSecret); toast.success("API key copied"); }} className="text-navy-500 hover:text-navy-800">
                <Copy size={15} />
              </button>
            </div>
            <div className="rounded-lg bg-night px-3 py-2 font-mono text-[11px] text-white/80">
              <span className="break-all">curl -X POST {LIVE_V2_URL} -d &quot;key={createdSecret}&amp;action=balance&quot;</span>
            </div>
          </div>
        )}

        <div className="divide-y divide-line-soft rounded-xl border border-line bg-white">
          {loading ? (
            <p className="px-4 py-4 text-xs text-navy-500">Loading keys…</p>
          ) : keys.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs text-navy-500">No API keys yet. Click &ldquo;Generate API key&rdquo; above to create one.</p>
          ) : (
            keys.map((k) => (
              <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-navy-900">{k.name}</p>
                  <p className="font-mono text-xs text-navy-500">{k.masked} · Created {fmtDate(k.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge status={k.status} />
                  {k.status === "active" && (
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => handleRevoke(k)}>Revoke</Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </SettingsSection>
  );
}

export function Organization() {
  const toast = useToast();
  const { user, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [organizationForm, setOrganizationForm] = useState({ name: user?.org_name || "", industry: "Technology", country: "Ghana", address: "", tin: "" });
  const updateOrganizationField = (fieldName) => (event) => setOrganizationForm((current) => ({ ...current, [fieldName]: event.target.value }));
  const saveOrganization = async () => {
    setSaving(true);
    const res = await updateProfile({ org_name: organizationForm.name.trim() });
    setSaving(false);
    if (res?.error) return toast.error(res.error);
    toast.success("Organization name saved to your workspace");
  };
  const planAllowances = [
    ["Sender IDs", "Unlimited"],
    ["Team seats", "10"],
    ["API access", "Enabled"],
  ];
  return (
    <>
      <PageHeader title="Organization" subtitle="Your company profile, plan and billing details." />
      <SettingsSection title="Company details" description="Appears on invoices and in sender ID applications to the networks."
        footer={<SaveButton loading={saving} onSave={saveOrganization} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization name" className="sm:col-span-2"><Input value={organizationForm.name} onChange={updateOrganizationField("name")} /></Field>
          <Field label="Industry"><Select value={organizationForm.industry} onChange={updateOrganizationField("industry")}>{INDUSTRY_OPTIONS.map((industry) => <option key={industry}>{industry}</option>)}</Select></Field>
          <Field label="Country"><Select value={organizationForm.country} onChange={updateOrganizationField("country")}>{COUNTRY_OPTIONS.map((country) => <option key={country}>{country}</option>)}</Select></Field>
          <Field label="Business address" className="sm:col-span-2"><Input value={organizationForm.address} onChange={updateOrganizationField("address")} /></Field>
          <Field label="Tax ID (TIN)"><Input className="font-mono" value={organizationForm.tin} onChange={updateOrganizationField("tin")} /></Field>
        </div>
      </SettingsSection>
      <SettingsSection title="Plan" description="What your workspace includes. Contact sales to change plans." flush>
        <div className="flex items-center justify-between gap-4 bg-night px-6 py-5 text-white">
          <div>
            <p className="text-[13px] text-white/55">Current plan</p>
            <p className="mt-1 font-display text-[26px] font-semibold leading-none tracking-display">{ORG.plan}</p>
          </div>
          <span className="rounded-full bg-gold-400 px-3 py-1 text-[12px] font-semibold text-night">Active</span>
        </div>
        <dl className="divide-y divide-line-soft">
          {planAllowances.map(([allowanceName, allowanceValue]) => (
            <div key={allowanceName} className="flex items-center justify-between px-6 py-3.5 text-sm">
              <dt className="text-navy-600">{allowanceName}</dt>
              <dd className="font-medium text-navy-900">{allowanceValue}</dd>
            </div>
          ))}
        </dl>
      </SettingsSection>
    </>
  );
}

export function Team() {
  const toast = useToast();
  const [teamMembers, setTeamMembers] = useState(TEAM);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: "", role: "Campaign Manager" });

  const sendInvite = () => {
    if (!/^\S+@\S+\.\S+$/.test(inviteForm.email)) return toast.error("Enter a valid email");
    setTeamMembers((current) => [...current, { id: `tm${Date.now()}`, name: inviteForm.email.split("@")[0], email: inviteForm.email, role: inviteForm.role, status: "invited", lastActive: null }]);
    toast.success("Invitation sent (demo)");
    setIsInviteOpen(false);
    setInviteForm({ email: "", role: "Campaign Manager" });
  };

  const removeMember = (memberId) => {
    setTeamMembers((current) => current.filter((member) => member.id !== memberId));
    toast.success("Member removed");
  };

  const columns = [
    { key: "name", header: "Member", render: (member) => (
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy-100 text-xs font-semibold text-navy-700">{initialsFromName(member.name)}</span>
        <div className="min-w-0"><p className="truncate font-medium capitalize text-navy-900">{member.name}</p><p className="truncate text-xs text-navy-500">{member.email}</p></div>
      </div>
    )},
    { key: "role", header: "Role", render: (member) => <span className="text-navy-700">{member.role}</span> },
    { key: "status", header: "Status", render: (member) => <Badge status={member.status === "invited" ? "pending" : "active"}>{member.status}</Badge> },
    { key: "lastActive", header: "Last active", render: (member) => <span className="text-navy-600">{member.lastActive ? relTime(member.lastActive) : "Never"}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (member) => <Button size="sm" variant="ghost" aria-label={`Remove ${member.name}`} icon={Trash2} onClick={() => removeMember(member.id)} /> },
  ];

  return (
    <>
      <PageHeader title="Team" subtitle={`${teamMembers.length} people have access to this workspace.`}
        actions={<Button icon={Plus} onClick={() => setIsInviteOpen(true)}>Invite member</Button>} />
      <DataTable columns={columns} rows={teamMembers} searchable={false} emptyIcon={Users2} />
      <Modal open={isInviteOpen} onClose={() => setIsInviteOpen(false)} title="Invite a team member"
        footer={<><Button variant="outline" onClick={() => setIsInviteOpen(false)}>Cancel</Button><Button icon={Mail} onClick={sendInvite}>Send invite</Button></>}>
        <div className="space-y-4">
          <Field label="Email address" required><Input type="email" value={inviteForm.email} onChange={(event) => setInviteForm({ ...inviteForm, email: event.target.value })} placeholder="colleague@horizonretail.gh" /></Field>
          <Field label="Role"><Select value={inviteForm.role} onChange={(event) => setInviteForm({ ...inviteForm, role: event.target.value })}>{TEAM_ROLE_OPTIONS.map((role) => <option key={role}>{role}</option>)}</Select></Field>
        </div>
      </Modal>
    </>
  );
}

const NOTIFICATION_TYPES = [
  ["campaignDone", "Campaign completed", "When a bulk campaign finishes sending"],
  ["lowCredits", "Low credit balance", "When your balance falls below 5,000 credits"],
  ["senderApproved", "Sender ID decisions", "Approvals and rejections of sender IDs"],
  ["apiErrors", "API error spikes", "When the API error rate rises sharply"],
  ["weeklyReport", "Weekly summary", "A weekly delivery performance digest"],
  ["productUpdates", "Product updates", "News about new Nexbridge Connect features"],
];

const NOTIFICATION_CHANNELS = [
  ["emailAlerts", Mail, "Email", ORG.user.email],
  ["smsAlerts", Smartphone, "SMS", "+233 20 123 4567"],
];

export function Notifications() {
  const toast = useToast();
  const [notificationPreferences, setNotificationPreferences] = useState({
    campaignDone: true, lowCredits: true, senderApproved: true, weeklyReport: false,
    apiErrors: true, productUpdates: false, smsAlerts: true, emailAlerts: true,
  });
  const togglePreference = (preferenceKey) => setNotificationPreferences((current) => ({ ...current, [preferenceKey]: !current[preferenceKey] }));
  const savePreferences = () => toast.success("Notification preferences saved");
  return (
    <>
      <PageHeader title="Notifications" subtitle="Choose what you hear about, and where." />
      <SettingsSection title="What to notify me about" description="Turn on only what needs your attention. Everything else stays in the activity log."
        flush footer={<SaveButton onSave={savePreferences} />}>
        <ul className="divide-y divide-line-soft">
          {NOTIFICATION_TYPES.map(([preferenceKey, preferenceTitle, preferenceDescription]) => (
            <li key={preferenceKey} className="flex items-center justify-between gap-6 px-6 py-4">
              <div><p className="text-sm font-medium text-navy-900">{preferenceTitle}</p><p className="mt-0.5 text-[13px] text-navy-500">{preferenceDescription}</p></div>
              <Toggle checked={notificationPreferences[preferenceKey]} onChange={() => togglePreference(preferenceKey)} label={preferenceTitle} />
            </li>
          ))}
        </ul>
      </SettingsSection>
      <SettingsSection title="Channels" description="Where we send the notifications you turned on." flush
        footer={<SaveButton onSave={savePreferences} />}>
        <ul className="divide-y divide-line-soft">
          {NOTIFICATION_CHANNELS.map(([preferenceKey, ChannelIcon, channelName, channelAddress]) => (
            <li key={preferenceKey} className="flex items-center justify-between gap-6 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface-sunken text-navy-600"><ChannelIcon size={17} /></span>
                <div><p className="text-sm font-medium text-navy-900">{channelName}</p><p className="text-[13px] text-navy-500">{channelAddress}</p></div>
              </div>
              <Toggle checked={notificationPreferences[preferenceKey]} onChange={() => togglePreference(preferenceKey)} label={channelName} />
            </li>
          ))}
        </ul>
      </SettingsSection>
    </>
  );
}

const ACTIVE_SESSIONS = [
  { id: 1, device: "Chrome on Windows", location: "Accra, Ghana", isCurrentDevice: true, lastSeen: "Active now" },
  { id: 2, device: "Safari on iPhone", location: "Accra, Ghana", isCurrentDevice: false, lastSeen: "2 hours ago" },
  { id: 3, device: "Firefox on macOS", location: "Kumasi, Ghana", isCurrentDevice: false, lastSeen: "3 days ago" },
];

export function Security() {
  const toast = useToast();
  const [isTwoFactorEnabled, setIsTwoFactorEnabled] = useState(true);
  const changeTwoFactor = (isEnabled) => {
    setIsTwoFactorEnabled(isEnabled);
    toast.info(isEnabled ? "Two-factor authentication on (demo)" : "Two-factor authentication off (demo)");
  };
  return (
    <>
      <PageHeader title="Security" subtitle="Protect your account and see where you're signed in." />
      <SettingsSection title="Password" description="Use at least 8 characters, including a number and a symbol."
        footer={<Button size="sm" icon={KeyRound} onClick={() => toast.success("Password updated (demo)")}>Update password</Button>}>
        <div className="grid max-w-md gap-4">
          <Field label="Current password"><PasswordInput /></Field>
          <Field label="New password"><PasswordInput /></Field>
          <Field label="Confirm new password"><PasswordInput /></Field>
        </div>
      </SettingsSection>
      <SettingsSection title="Two-factor authentication" description="Ask for a code from your authenticator app each time you sign in.">
        <div className="flex items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <span className={`grid h-10 w-10 place-items-center rounded-lg ${isTwoFactorEnabled ? "bg-emerald-50 text-emerald-600" : "bg-surface-sunken text-navy-500"}`}><ShieldCheck size={19} /></span>
            <div>
              <p className="text-sm font-medium text-navy-900">Authenticator app</p>
              <p className="text-[13px] text-navy-500">{isTwoFactorEnabled ? "On. Codes are required at sign-in." : "Off. Only your password is required."}</p>
            </div>
          </div>
          <Toggle checked={isTwoFactorEnabled} onChange={changeTwoFactor} label="Two-factor authentication" />
        </div>
      </SettingsSection>
      <SettingsSection title="Where you're signed in" description="Sign out of any device you don't recognise." flush
        footer={<Button size="sm" variant="outline" icon={LogOut} onClick={() => toast.success("Signed out other sessions")}>Sign out all other devices</Button>}>
        <ul className="divide-y divide-line-soft">
          {ACTIVE_SESSIONS.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-4 px-6 py-4">
              <div className="flex items-center gap-3.5">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface-sunken text-navy-600"><Monitor size={17} /></span>
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-navy-900">{session.device}{session.isCurrentDevice && <Badge tone="green">This device</Badge>}</p>
                  <p className="text-[13px] text-navy-500">{session.location}<span className="mx-1.5 text-navy-300">/</span>{session.lastSeen}</p>
                </div>
              </div>
              {!session.isCurrentDevice && <Button size="sm" variant="ghost" onClick={() => toast.success("Session revoked")}>Sign out</Button>}
            </li>
          ))}
        </ul>
      </SettingsSection>
    </>
  );
}

const THEME_MODES = [
  { id: "light", label: "Light", desc: "Crisp white surfaces", icon: Sun, previewBg: "bg-[#f5f6f4]", previewCard: "bg-white border-[#e5e8e6]", previewText: "bg-[#121c1b]" },
  { id: "dark", label: "Dark", desc: "Deep obsidian-teal", icon: Moon, previewBg: "bg-[#0a1211]", previewCard: "bg-[#101b19] border-[#213330]", previewText: "bg-[#eef2f1]" },
  { id: "system", label: "System", desc: "Matches your device OS", icon: Laptop, previewBg: "bg-gradient-to-r from-[#f5f6f4] 50% to-[#0a1211] 50%", previewCard: "bg-white/90 border-[#d7dcd9]", previewText: "bg-[#0d6b5b]" },
];

export function Appearance() {
  const toast = useToast();
  const {
    theme, accent, customHex, sidebarStyle, sidebarCollapsed, density, radius, fontScale,
    reducedMotion, highContrast, startPage, showUsd, usdRate, syncStatus,
    dashboardWidgets, setPref, setWidgetVisible, resetPrefs,
  } = useTheme();

  const optionBtn = (active) =>
    `rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition ${
      active
        ? "border-brand-600 bg-brand-50 text-brand-700 ring-2 ring-brand-600/20"
        : "border-line bg-surface text-navy-700 hover:border-line-strong hover:bg-surface-muted"
    }`;

  return (
    <>
      <PageHeader
        title="Appearance & Preferences"
        subtitle="Customize theme mode, custom accent colors, layout density, currency display, and dashboard widgets."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={syncStatus === "synced" ? "green" : syncStatus === "saving" ? "amber" : "gray"}>
              {syncStatus === "synced" ? "Synced to account" : syncStatus === "saving" ? "Saving…" : "Saved locally"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={() => { resetPrefs(); toast.success("Appearance reset to defaults"); }}
            >
              Reset defaults
            </Button>
          </div>
        }
      />

      {/* 1. Theme mode */}
      <SettingsSection
        title="Theme mode"
        description="Switch between Light, Dark, or automatically match your operating system."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {THEME_MODES.map((m) => {
            const active = theme === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPref("theme", m.id)}
                className={`group rounded-2xl border p-3 text-left transition ${
                  active
                    ? "border-brand-600 bg-brand-50/40 ring-2 ring-brand-600/20"
                    : "border-line bg-surface hover:border-line-strong"
                }`}
              >
                <div className={`mb-3 h-16 overflow-hidden rounded-xl border border-line p-2.5 ${m.previewBg}`}>
                  <div className={`h-full rounded-lg border p-2 ${m.previewCard}`}>
                    <div className={`h-2 w-12 rounded-full ${m.previewText}`} />
                    <div className="mt-2 flex gap-1.5">
                      <span className="h-2 w-8 rounded-full bg-brand-500" />
                      <span className="h-2 w-5 rounded-full bg-gold-400" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                    <m.icon size={15} className={active ? "text-brand-600" : "text-navy-400"} />
                    {m.label}
                  </span>
                  {active && (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
                      <Check size={12} />
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-navy-500">{m.desc}</p>
              </button>
            );
          })}
        </div>
      </SettingsSection>

      {/* 2. Accent color + Custom Hex picker */}
      <SettingsSection
        title="Accent color"
        description="Applies immediately to buttons, hero glow, DeltaFlow streams, and active indicators."
      >
        <div className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {ACCENT_OPTIONS.map((opt) => {
              const active = accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPref("accent", opt.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-brand-600 bg-brand-50/50 ring-2 ring-brand-600/20"
                      : "border-line bg-surface hover:border-line-strong"
                  }`}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className="h-6 w-6 rounded-full shadow-sm ring-2 ring-white/80" style={{ backgroundColor: opt.swatch }} />
                    {active && <Check size={14} className="text-brand-600" />}
                  </span>
                  <span className="mt-2.5 text-xs font-semibold text-navy-900">{opt.name}</span>
                  <span className="text-[11px] text-navy-500">{opt.desc}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPref("accent", "custom")}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                accent === "custom"
                  ? "border-brand-600 bg-brand-50/50 ring-2 ring-brand-600/20"
                  : "border-line bg-surface hover:border-line-strong"
              }`}
            >
              <span className="flex w-full items-center justify-between">
                <span className="h-6 w-6 rounded-full shadow-sm ring-2 ring-white/80" style={{ backgroundColor: customHex }} />
                {accent === "custom" && <Check size={14} className="text-brand-600" />}
              </span>
              <span className="mt-2.5 text-xs font-semibold text-navy-900">Custom Hex</span>
              <span className="font-mono text-[11px] text-navy-500">{customHex}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-muted px-4 py-3">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-navy-800">
              <span>Pick any brand color:</span>
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(customHex) ? customHex : "#0d6b5b"}
                onChange={(e) => { setPref("customHex", e.target.value); setPref("accent", "custom"); }}
                className="h-8 w-10 cursor-pointer rounded-md border border-line bg-transparent p-0.5"
              />
            </label>
            <Input
              value={customHex}
              onChange={(e) => {
                const v = e.target.value;
                setPref("customHex", v);
                if (/^#[0-9a-fA-F]{6}$/.test(v)) setPref("accent", "custom");
              }}
              placeholder="#0d6b5b"
              className="w-32 font-mono text-xs"
            />
            <span className="text-xs text-navy-500">Auto-generates full light, dark, and hero color ramps.</span>
          </div>
        </div>
      </SettingsSection>

      {/* 3. Layout & Visual Style */}
      <SettingsSection
        title="Layout & typography"
        description="Fine-tune sidebar appearance, density, corner roundness, and text size."
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-500">Sidebar style</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "night", label: "Deep Night", sub: "Always dark rail" },
                  { id: "adaptive", label: "Adaptive", sub: "Follows Light/Dark" },
                ].map((s) => (
                  <button key={s.id} type="button" onClick={() => setPref("sidebarStyle", s.id)} className={optionBtn(sidebarStyle === s.id)}>
                    <span className="block text-sm font-semibold">{s.label}</span>
                    <span className="block text-[11px] opacity-75">{s.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-500">Interface density</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "comfortable", label: "Comfortable", sub: "Airy default spacing" },
                  { id: "compact", label: "Compact", sub: "More rows on screen" },
                ].map((d) => (
                  <button key={d.id} type="button" onClick={() => setPref("density", d.id)} className={optionBtn(density === d.id)}>
                    <span className="block text-sm font-semibold">{d.label}</span>
                    <span className="block text-[11px] opacity-75">{d.sub}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-500">Corner style</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "sharp", label: "Sharp" },
                  { id: "rounded", label: "Rounded" },
                  { id: "soft", label: "Soft" },
                ].map((r) => (
                  <button key={r.id} type="button" onClick={() => setPref("radius", r.id)} className={optionBtn(radius === r.id)}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-500">Text size</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "sm", label: "Small" },
                  { id: "md", label: "Default" },
                  { id: "lg", label: "Large" },
                ].map((f) => (
                  <button key={f.id} type="button" onClick={() => setPref("fontScale", f.id)} className={optionBtn(fontScale === f.id)}>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-line bg-surface-muted px-4 py-3">
            <div>
              <p className="text-sm font-medium text-navy-900">Start with collapsed sidebar</p>
              <p className="text-xs text-navy-500">Keep the navigation rail compact for extra workspace width.</p>
            </div>
            <Toggle checked={sidebarCollapsed} onChange={(v) => setPref("sidebarCollapsed", v)} label="Collapsed sidebar" />
          </div>
        </div>
      </SettingsSection>

      {/* 4. Dashboard customization */}
      <SettingsSection
        title="Dashboard widgets"
        description="Choose which sections appear on your home dashboard (/app)."
        flush
      >
        <ul className="divide-y divide-line-soft">
          {[
            { key: "hero", label: "Welcome hero & live stats", desc: "Greeting banner, quick action buttons, and GHS balance overview." },
            { key: "quickBuy", label: "Instant quick-buy bar", desc: "1-click SMS numbers, disposable email codes, and Quick SMS strip." },
            { key: "pulseChart", label: "7-day spend & order pulse", desc: "Daily GHS wallet spend and order volume trend chart." },
            { key: "quickHub", label: "Quick launch hub", desc: "4-card shortcuts to SMM Growth, SMS Numbers, Email Codes, and API v2." },
          ].map((w) => (
            <li key={w.key} className="flex items-center justify-between gap-4 px-6 py-4">
              <div>
                <p className="text-sm font-medium text-navy-900">{w.label}</p>
                <p className="text-xs text-navy-500">{w.desc}</p>
              </div>
              <Toggle
                checked={dashboardWidgets[w.key] !== false}
                onChange={(v) => setWidgetVisible(w.key, v)}
                label={w.label}
              />
            </li>
          ))}
        </ul>
      </SettingsSection>

      {/* 5. Start page & Currency display */}
      <SettingsSection
        title="Workspace & currency"
        description="Pick which page opens when you sign in and whether USD equivalents appear next to GHS."
      >
        <div className="space-y-4">
          <Field label="Default start page after sign-in">
            <Select value={startPage} onChange={(e) => setPref("startPage", e.target.value)} className="sm:max-w-sm">
              {START_PAGE_OPTIONS.map((opt) => (
                <option key={opt.to} value={opt.to}>{opt.label}</option>
              ))}
            </Select>
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface-muted px-4 py-3">
            <div>
              <p className="text-sm font-medium text-navy-900">Show USD equivalent next to GHS</p>
              <p className="text-xs text-navy-500">Displays approximate USD values across balances and service prices (e.g. GH₵15.50 (~$1.00)).</p>
            </div>
            <Toggle checked={showUsd} onChange={(v) => setPref("showUsd", v)} label="Show USD equivalent" />
          </div>

          {showUsd && (
            <Field label="Reference exchange rate (GHS per 1 USD)" hint="Used for display estimates only; billing remains in GHS.">
              <Input
                type="number"
                step="0.1"
                min="1"
                value={usdRate}
                onChange={(e) => setPref("usdRate", Number(e.target.value) || 15.5)}
                className="w-40 font-mono"
              />
            </Field>
          )}
        </div>
      </SettingsSection>

      {/* 6. Accessibility */}
      <SettingsSection
        title="Accessibility"
        description="Adjust animations and visual contrast for comfortable reading."
        flush
      >
        <ul className="divide-y divide-line-soft">
          <li className="flex items-center justify-between gap-4 px-6 py-4">
            <div>
              <p className="text-sm font-medium text-navy-900">Reduce motion</p>
              <p className="text-xs text-navy-500">Disable animated pulses, transitions, and shimmer effects.</p>
            </div>
            <Toggle checked={reducedMotion} onChange={(v) => setPref("reducedMotion", v)} label="Reduce motion" />
          </li>
          <li className="flex items-center justify-between gap-4 px-6 py-4">
            <div>
              <p className="text-sm font-medium text-navy-900">High-contrast borders</p>
              <p className="text-xs text-navy-500">Increase border visibility around cards, tables, and form inputs.</p>
            </div>
            <Toggle checked={highContrast} onChange={(v) => setPref("highContrast", v)} label="High-contrast borders" />
          </li>
        </ul>
      </SettingsSection>
    </>
  );
}
