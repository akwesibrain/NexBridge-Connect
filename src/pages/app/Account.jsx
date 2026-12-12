import { useState } from "react";
import {
  Users2, Plus, Trash2, ShieldCheck, Smartphone, Mail, KeyRound, LogOut, Monitor, Camera,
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
import { relTime } from "../../lib/format";
import { ORG, TEAM } from "../../data/mock";

const INDUSTRY_OPTIONS = ["Retail", "Finance", "Healthcare", "Education", "Government", "Technology"];
const COUNTRY_OPTIONS = ["Ghana", "Nigeria", "Kenya", "South Africa"];
const TEAM_ROLE_OPTIONS = ["Administrator", "Campaign Manager", "Analyst (read-only)", "Billing"];

function initialsFromName(fullName) {
  return fullName.split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase();
}

function SaveButton({ onSave }) {
  return <Button size="sm" onClick={onSave}>Save changes</Button>;
}

export function Profile() {
  const toast = useToast();
  const { user } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.full_name || user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    role: user?.role === "admin" ? "Administrator" : "Account Owner",
  });
  const updateProfileField = (fieldName) => (event) => setProfileForm((current) => ({ ...current, [fieldName]: event.target.value }));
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
        footer={<SaveButton onSave={() => toast.success("Profile updated")} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><Input value={profileForm.name} onChange={updateProfileField("name")} /></Field>
          <Field label="Role" hint="Set by your workspace administrator."><Input value={profileForm.role} onChange={updateProfileField("role")} disabled /></Field>
          <Field label="Email"><Input type="email" value={profileForm.email} onChange={updateProfileField("email")} /></Field>
          <Field label="Phone"><Input value={profileForm.phone} onChange={updateProfileField("phone")} /></Field>
        </div>
      </SettingsSection>
    </>
  );
}

export function Organization() {
  const toast = useToast();
  const { user } = useAuth();
  const [organizationForm, setOrganizationForm] = useState({ name: user?.org_name || "", industry: "Technology", country: "Ghana", address: "", tin: "" });
  const updateOrganizationField = (fieldName) => (event) => setOrganizationForm((current) => ({ ...current, [fieldName]: event.target.value }));
  const planAllowances = [
    ["Sender IDs", "Unlimited"],
    ["Team seats", "10"],
    ["API access", "Enabled"],
  ];
  return (
    <>
      <PageHeader title="Organization" subtitle="Your company profile, plan and billing details." />
      <SettingsSection title="Company details" description="Appears on invoices and in sender ID applications to the networks."
        footer={<SaveButton onSave={() => toast.success("Organization updated")} />}>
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
        footer={<Button size="sm" variant="outline" icon={LogOut} onClick={() => toast.success("Signed out other sessions (demo)")}>Sign out all other devices</Button>}>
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
              {!session.isCurrentDevice && <Button size="sm" variant="ghost" onClick={() => toast.success("Session revoked (demo)")}>Sign out</Button>}
            </li>
          ))}
        </ul>
      </SettingsSection>
    </>
  );
}
