import { useMemo, useState } from "react";
import {
  MessageSquare, Route, ShieldCheck, Radio, KeyRound, Ban, Check, X, Plus, Trash2, RefreshCw,
  ArrowRightLeft, Clock, CheckCircle2, XCircle, Activity, Zap, Monitor, LogOut, Globe2, AlertTriangle, Eye,
} from "lucide-react";
import { cn } from "../../lib/cn";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import DataTable from "../../components/ui/DataTable";
import DemoNotice from "../../components/ui/DemoNotice";
import SettingsSection from "../../components/ui/SettingsSection";
import { Field, Input, Select, Toggle, Textarea } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { usePlatformControls } from "../../lib/platformControls.jsx";
import { fmtInt, fmtDateTime, relTime, fmtDate } from "../../lib/format";
import {
  PLATFORM_MESSAGES, ROUTES, ROUTE_PROVIDERS, FLAGGED_MESSAGES, BLOCKED_KEYWORDS, BLOCKED_NUMBERS,
  OPT_OUT_TOTAL, ADMIN_SESSIONS, ADMIN_PERMISSIONS, ADMIN_ROLES, ANNOUNCEMENT_HISTORY,
} from "../../data/mock";

const DEMO = <DemoNotice>Illustrative data. Actions in the admin console are simulated and are not connected to a backend.</DemoNotice>;

/* ---------- Message log ---------- */

function DeliveryTrail({ message }) {
  const submittedTime = new Date(message.submittedAt).getTime();
  const trailSteps = [
    { label: "Accepted from customer", detail: message.customer, time: submittedTime, isReached: true },
    { label: `Routed to ${message.network}`, detail: "Primary route", time: submittedTime + 120, isReached: true },
    message.status === "failed"
      ? { label: "Failed", detail: message.failureReason, time: submittedTime + (message.latencyMs ?? 0), isReached: true, isFailure: true }
      : { label: "Delivered to handset", detail: message.status === "pending" ? "Waiting for the network's delivery report" : `${fmtInt(message.latencyMs)} ms end to end`, time: submittedTime + (message.latencyMs ?? 0), isReached: message.status === "delivered" },
  ];
  return (
    <ol className="space-y-0">
      {trailSteps.map((trailStep, stepIndex) => (
        <li key={trailStep.label} className="relative flex gap-3 pb-5 last:pb-0">
          {stepIndex < trailSteps.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-line" />}
          <span className={cn("relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2",
            trailStep.isFailure ? "border-red-500 bg-red-500" : trailStep.isReached ? "border-brand-600 bg-brand-600" : "border-line-strong bg-white")} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-navy-900">{trailStep.label}</p>
            <p className="text-[12.5px] text-navy-500">{trailStep.detail}{trailStep.isReached && <> <span className="text-navy-300">/</span> {new Date(trailStep.time).toLocaleTimeString("en-GB")}</>}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function AdminMessages() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedMessage, setSelectedMessage] = useState(null);
  const newestFirstMessages = useMemo(() => [...PLATFORM_MESSAGES].sort((first, second) => new Date(second.submittedAt) - new Date(first.submittedAt)), []);
  const visibleMessages = statusFilter === "all" ? newestFirstMessages : newestFirstMessages.filter((message) => message.status === statusFilter);
  const countByStatus = (statusName) => PLATFORM_MESSAGES.filter((message) => message.status === statusName).length;

  const columns = [
    { key: "id", header: "Message", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.id}</span> },
    { key: "customer", header: "Customer", render: (r) => <span className="font-medium text-navy-900">{r.customer}</span> },
    { key: "sender", header: "Sender", render: (r) => <span className="font-mono text-[12px] text-navy-700">{r.sender}</span> },
    { key: "recipient", header: "Recipient", render: (r) => <span className="tabular">{r.recipient}</span> },
    { key: "network", header: "Network", render: (r) => <span className="text-navy-600">{r.network}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "latencyMs", header: "Latency", align: "right", render: (r) => <span className="font-mono text-xs text-navy-600">{r.latencyMs ? `${fmtInt(r.latencyMs)} ms` : "-"}</span> },
    { key: "submittedAt", header: "Sent", render: (r) => <span className="text-navy-600" title={fmtDateTime(r.submittedAt)}>{relTime(r.submittedAt)}</span> },
  ];

  const blockRecipient = () => {
    recordAuditEvent("Blocked number", selectedMessage.recipient);
    toast.success(`${selectedMessage.recipient} blocked platform-wide (demo)`);
    setSelectedMessage(null);
  };
  const resendMessage = () => {
    recordAuditEvent("Resent message", selectedMessage.id);
    toast.success("Message requeued on the failover route (demo)");
    setSelectedMessage(null);
  };

  return (
    <>
      <PageHeader title="Message log" subtitle="Every message on the platform, across all customers. Open one to see its delivery trail." />
      {DEMO}
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Messages in view" value={fmtInt(PLATFORM_MESSAGES.length)} icon={MessageSquare} tone="brand" />
        <StatCard label="Delivered" value={fmtInt(countByStatus("delivered"))} icon={CheckCircle2} tone="green" />
        <StatCard label="Failed" value={fmtInt(countByStatus("failed"))} icon={XCircle} tone="red" />
        <StatCard label="Awaiting report" value={fmtInt(countByStatus("pending"))} icon={Clock} tone="amber" />
      </StatGroup>
      <DataTable key={statusFilter} columns={columns} rows={visibleMessages} pageSize={12} dense
        searchKeys={["id", "customer", "sender", "recipient", "network", "content"]} onRowClick={setSelectedMessage} emptyIcon={MessageSquare}
        toolbar={<Tabs value={statusFilter} onChange={setStatusFilter} tabs={[
          { id: "all", label: "All", count: PLATFORM_MESSAGES.length },
          { id: "delivered", label: "Delivered", count: countByStatus("delivered") },
          { id: "failed", label: "Failed", count: countByStatus("failed") },
          { id: "pending", label: "Pending", count: countByStatus("pending") },
        ]} />} />

      <Modal open={!!selectedMessage} onClose={() => setSelectedMessage(null)} size="lg" title="Message details" subtitle={selectedMessage?.id}
        footer={selectedMessage && <>
          <Button variant="outline" icon={Ban} onClick={blockRecipient}>Block recipient</Button>
          {selectedMessage.status === "failed" && <Button icon={RefreshCw} onClick={resendMessage}>Resend on failover route</Button>}
        </>}>
        {selectedMessage && (
          <div className="grid gap-6 sm:grid-cols-[1fr_220px]">
            <div>
              <div className="rounded-2xl rounded-bl-md bg-surface-sunken px-4 py-3 text-sm leading-relaxed text-navy-800">{selectedMessage.content}</div>
              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {[["Customer", selectedMessage.customer], ["Sender ID", selectedMessage.sender], ["Recipient", selectedMessage.recipient], ["Network", selectedMessage.network], ["Parts", selectedMessage.segments], ["Status", <Badge key="status" status={selectedMessage.status} />]].map(([detailLabel, detailValue]) => (
                  <div key={detailLabel}><dt className="text-[12.5px] text-navy-500">{detailLabel}</dt><dd className="mt-0.5 font-medium text-navy-900">{detailValue}</dd></div>
                ))}
              </dl>
            </div>
            <div>
              <p className="mb-3 text-[12.5px] font-medium text-navy-500">Delivery trail</p>
              <DeliveryTrail message={selectedMessage} />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

/* ---------- Routing ---------- */

const ROUTE_HEALTH_CLASSES = { healthy: "text-emerald-700 bg-emerald-500", degraded: "text-amber-700 bg-amber-500", disabled: "text-navy-500 bg-navy-300" };

export function AdminRouting() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [routes, setRoutes] = useState(ROUTES);
  const [routeToFailOver, setRouteToFailOver] = useState(null);

  const updateRoute = (routeId, changes) => setRoutes((current) => current.map((route) => (route.id === routeId ? { ...route, ...changes } : route)));
  const toggleRoute = (route, isEnabled) => {
    updateRoute(route.id, { enabled: isEnabled });
    recordAuditEvent(isEnabled ? "Enabled route" : "Disabled route", route.network);
    toast.success(`${route.network} route ${isEnabled ? "enabled" : "disabled"} (demo)`);
  };
  const failOver = () => {
    const route = routeToFailOver;
    updateRoute(route.id, { primaryProvider: route.failoverProvider, failoverProvider: route.primaryProvider, health: "healthy" });
    recordAuditEvent("Switched route to failover", `${route.network}: ${route.failoverProvider}`);
    toast.success(`${route.network} traffic now goes through ${route.failoverProvider} (demo)`);
  };
  const totalThroughput = routes.filter((route) => route.enabled).reduce((total, route) => total + route.tps, 0);
  const totalCapacity = routes.filter((route) => route.enabled).reduce((total, route) => total + route.tpsCap, 0);

  return (
    <>
      <PageHeader title="Routing" subtitle="Which provider carries each network's traffic, how fast, and what happens when it fails." />
      {DEMO}
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Live throughput" value={`${fmtInt(totalThroughput)} msg/s`} icon={Activity} tone="brand" />
        <StatCard label="Capacity in use" value={`${Math.round((totalThroughput / totalCapacity) * 100)}%`} icon={Zap} tone="amber" />
        <StatCard label="Routes enabled" value={`${routes.filter((route) => route.enabled).length} of ${routes.length}`} icon={Route} tone="green" />
        <StatCard label="Degraded" value={routes.filter((route) => route.enabled && route.health === "degraded").length} icon={AlertTriangle} tone="red" />
      </StatGroup>
      <div className="grid gap-5 lg:grid-cols-2">
        {routes.map((route) => {
          const routeHealth = route.enabled ? route.health : "disabled";
          const capacityPercent = Math.round((route.tps / route.tpsCap) * 100);
          return (
            <Card key={route.id} className={cn("overflow-hidden", !route.enabled && "opacity-70")}>
              <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5">
                <div>
                  <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-navy-900">{route.network}</h3>
                  <p className={cn("mt-1 inline-flex items-center gap-1.5 text-[12.5px] font-medium capitalize", ROUTE_HEALTH_CLASSES[routeHealth].split(" ")[0])}>
                    <span className={cn("h-2 w-2 rounded-full", ROUTE_HEALTH_CLASSES[routeHealth].split(" ")[1])} />{routeHealth}
                  </p>
                </div>
                <Toggle checked={route.enabled} onChange={(isEnabled) => toggleRoute(route, isEnabled)} label={`${route.network} route`} />
              </div>
              <dl className="grid grid-cols-3 gap-px border-y border-line bg-line">
                {[["Throughput", `${route.tps}/s`], ["Latency", `${fmtInt(route.latencyMs)} ms`], ["Delivery", `${route.deliveryRate}%`]].map(([metricLabel, metricValue]) => (
                  <div key={metricLabel} className="bg-white px-5 py-3"><dt className="text-[12px] text-navy-500">{metricLabel}</dt><dd className="mt-0.5 font-display text-[18px] font-semibold text-navy-900 tabular">{metricValue}</dd></div>
                ))}
              </dl>
              <div className="space-y-4 px-5 py-4">
                <div>
                  <div className="mb-1.5 flex justify-between text-[12.5px]"><span className="text-navy-500">Capacity</span><span className="text-navy-700 tabular">{route.tps} of {route.tpsCap} msg/s</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-navy-100"><div className={cn("h-full rounded-full", capacityPercent > 80 ? "bg-amber-500" : "bg-brand-600")} style={{ width: `${capacityPercent}%` }} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Primary provider">
                    <Select value={route.primaryProvider} onChange={(event) => { updateRoute(route.id, { primaryProvider: event.target.value }); recordAuditEvent("Changed primary provider", `${route.network}: ${event.target.value}`); }}>
                      {ROUTE_PROVIDERS.map((provider) => <option key={provider}>{provider}</option>)}
                    </Select>
                  </Field>
                  <Field label="Failover provider">
                    <Select value={route.failoverProvider} onChange={(event) => { updateRoute(route.id, { failoverProvider: event.target.value }); recordAuditEvent("Changed failover provider", `${route.network}: ${event.target.value}`); }}>
                      {ROUTE_PROVIDERS.map((provider) => <option key={provider}>{provider}</option>)}
                    </Select>
                  </Field>
                </div>
                <Field label="Throughput cap" hint="Messages per second sent to this provider.">
                  <Input type="number" value={route.tpsCap} onChange={(event) => updateRoute(route.id, { tpsCap: Math.max(1, Number(event.target.value) || 1) })} />
                </Field>
              </div>
              <div className="flex justify-end border-t border-line bg-surface-muted/60 px-5 py-3">
                <Button size="sm" variant="outline" icon={ArrowRightLeft} disabled={!route.enabled} onClick={() => setRouteToFailOver(route)}>Fail over now</Button>
              </div>
            </Card>
          );
        })}
      </div>
      <Confirm open={!!routeToFailOver} onClose={() => setRouteToFailOver(null)} onConfirm={failOver} title="Fail over this route?" confirmLabel="Fail over"
        message={routeToFailOver && `All ${routeToFailOver.network} traffic will move from ${routeToFailOver.primaryProvider} to ${routeToFailOver.failoverProvider} immediately. Messages already in flight are not affected.`} />
    </>
  );
}

/* ---------- Compliance ---------- */

export function AdminCompliance() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [activeSection, setActiveSection] = useState("queue");
  const [flaggedMessages, setFlaggedMessages] = useState(FLAGGED_MESSAGES);
  const [blockedKeywords, setBlockedKeywords] = useState(BLOCKED_KEYWORDS);
  const [newKeyword, setNewKeyword] = useState("");
  const [blockedNumbers, setBlockedNumbers] = useState(BLOCKED_NUMBERS);
  const [isAddingNumber, setIsAddingNumber] = useState(false);
  const [numberForm, setNumberForm] = useState({ number: "", reason: "" });

  const decideFlaggedMessage = (flaggedMessage, decision) => {
    setFlaggedMessages((current) => current.filter((message) => message.id !== flaggedMessage.id));
    recordAuditEvent(decision === "allow" ? "Allowed flagged message" : "Blocked flagged message", flaggedMessage.customer);
    toast.success(decision === "allow" ? "Message released for sending (demo)" : `Blocked, and ${flaggedMessage.customer} has been warned (demo)`);
  };
  const addKeyword = (event) => {
    event.preventDefault();
    const keyword = newKeyword.trim().toLowerCase();
    if (!keyword) return;
    if (blockedKeywords.includes(keyword)) return toast.error("That phrase is already blocked");
    setBlockedKeywords((current) => [...current, keyword]);
    recordAuditEvent("Blocked keyword", keyword);
    setNewKeyword("");
  };
  const removeKeyword = (keyword) => {
    setBlockedKeywords((current) => current.filter((existingKeyword) => existingKeyword !== keyword));
    recordAuditEvent("Unblocked keyword", keyword);
  };
  const addBlockedNumber = () => {
    if (!/^\+?\d{9,15}$/.test(numberForm.number.replace(/\s/g, ""))) return toast.error("Enter a phone number in international format");
    if (!numberForm.reason.trim()) return toast.error("Add a reason");
    setBlockedNumbers((current) => [{ id: `bn${Date.now()}`, number: numberForm.number.replace(/\s/g, ""), reason: numberForm.reason, addedBy: "you", added: new Date().toISOString() }, ...current]);
    recordAuditEvent("Blocked number", numberForm.number);
    setNumberForm({ number: "", reason: "" });
    setIsAddingNumber(false);
  };

  const blockedNumberColumns = [
    { key: "number", header: "Number", render: (r) => <span className="font-mono text-[12.5px] text-navy-900">{r.number}</span> },
    { key: "reason", header: "Reason", render: (r) => <span className="text-navy-700">{r.reason}</span> },
    { key: "addedBy", header: "Added by", render: (r) => <span className="font-mono text-[12px] text-navy-600">{r.addedBy}</span> },
    { key: "added", header: "Added", render: (r) => <span className="text-navy-600">{fmtDate(r.added)}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => (
      <Button size="sm" variant="ghost" icon={Trash2} aria-label={`Unblock ${r.number}`}
        onClick={() => { setBlockedNumbers((current) => current.filter((blockedNumber) => blockedNumber.id !== r.id)); recordAuditEvent("Unblocked number", r.number); }} />
    ) },
  ];

  return (
    <>
      <PageHeader title="Compliance" subtitle="Hold back harmful messages before they reach anyone, and control what can be sent and to whom." />
      {DEMO}
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Waiting for review" value={flaggedMessages.length} icon={ShieldCheck} tone="amber" />
        <StatCard label="Blocked phrases" value={blockedKeywords.length} icon={Ban} tone="red" />
        <StatCard label="Blocked numbers" value={blockedNumbers.length} icon={XCircle} tone="red" />
        <StatCard label="Opted out (STOP)" value={fmtInt(OPT_OUT_TOTAL)} icon={Check} tone="navy" />
      </StatGroup>
      <Tabs className="mb-5" value={activeSection} onChange={setActiveSection} tabs={[
        { id: "queue", label: "Review queue", count: flaggedMessages.length },
        { id: "keywords", label: "Blocked phrases", count: blockedKeywords.length },
        { id: "numbers", label: "Blocked numbers", count: blockedNumbers.length },
      ]} />

      {activeSection === "queue" && (
        flaggedMessages.length === 0 ? (
          <Card className="grid place-items-center px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={24} /></span>
            <p className="mt-4 font-medium text-navy-900">The review queue is clear</p>
            <p className="mt-1 text-sm text-navy-500">New messages that match a rule will appear here before they're sent.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {flaggedMessages.map((flaggedMessage) => (
              <Card key={flaggedMessage.id} className="overflow-hidden">
                <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-medium text-navy-900">{flaggedMessage.customer}</span>
                      <span className="text-navy-300">/</span>
                      <span className="font-mono text-[12px] text-navy-600">{flaggedMessage.sender}</span>
                      <span className="text-navy-300">/</span>
                      <span className="text-navy-500">{fmtInt(flaggedMessage.recipients)} recipients</span>
                      <span className="text-navy-300">/</span>
                      <span className="text-navy-500">{relTime(flaggedMessage.flaggedAt)}</span>
                    </div>
                    <p className="mt-3 rounded-2xl rounded-bl-md bg-surface-sunken px-4 py-3 text-sm leading-relaxed text-navy-800">{flaggedMessage.content}</p>
                    <p className="mt-3 flex items-center gap-2 text-[13px] text-amber-800"><AlertTriangle size={14} />{flaggedMessage.reason}</p>
                  </div>
                  <div className="flex shrink-0 gap-2 lg:flex-col">
                    <Button size="sm" variant="danger" icon={Ban} onClick={() => decideFlaggedMessage(flaggedMessage, "block")}>Block and warn</Button>
                    <Button size="sm" variant="outline" icon={Check} onClick={() => decideFlaggedMessage(flaggedMessage, "allow")}>Allow</Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeSection === "keywords" && (
        <Card>
          <CardHeader title="Blocked phrases" subtitle="Any message containing one of these is held for review instead of being sent." />
          <CardBody>
            <form onSubmit={addKeyword} className="flex gap-2">
              <Input value={newKeyword} onChange={(event) => setNewKeyword(event.target.value)} placeholder="Add a word or phrase" aria-label="New blocked phrase" />
              <Button type="submit" icon={Plus}>Add</Button>
            </form>
            <ul className="mt-5 flex flex-wrap gap-2">
              {blockedKeywords.map((keyword) => (
                <li key={keyword} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted py-1 pl-3 pr-1.5 font-mono text-[12.5px] text-navy-800">
                  {keyword}
                  <button aria-label={`Remove ${keyword}`} onClick={() => removeKeyword(keyword)} className="rounded-full p-0.5 text-navy-400 transition hover:bg-red-50 hover:text-red-600"><X size={13} /></button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {activeSection === "numbers" && (
        <>
          <DataTable columns={blockedNumberColumns} rows={blockedNumbers} searchKeys={["number", "reason", "addedBy"]} emptyIcon={Ban}
            toolbar={<Button size="sm" icon={Plus} onClick={() => setIsAddingNumber(true)}>Block a number</Button>} />
          <Modal open={isAddingNumber} onClose={() => setIsAddingNumber(false)} title="Block a number" subtitle="No customer will be able to message this number."
            footer={<><Button variant="outline" onClick={() => setIsAddingNumber(false)}>Cancel</Button><Button variant="danger" icon={Ban} onClick={addBlockedNumber}>Block number</Button></>}>
            <div className="space-y-4">
              <Field label="Phone number" required><Input value={numberForm.number} onChange={(event) => setNumberForm({ ...numberForm, number: event.target.value })} placeholder="+233 24 000 0000" /></Field>
              <Field label="Reason" required><Input value={numberForm.reason} onChange={(event) => setNumberForm({ ...numberForm, reason: event.target.value })} placeholder="Recipient asked to stop all messages" /></Field>
            </div>
          </Modal>
        </>
      )}
    </>
  );
}

/* ---------- Platform security ---------- */

export function AdminSecurity() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [securityPolicy, setSecurityPolicy] = useState({ requireAdminTwoFactor: true, requireCustomerTwoFactor: false, sessionTimeoutMinutes: "30", minimumPasswordLength: "12", enforceIpAllowlist: true });
  const [allowedIpRanges, setAllowedIpRanges] = useState(["41.215.160.0/24", "154.160.4.0/24"]);
  const [newIpRange, setNewIpRange] = useState("");
  const [adminSessions, setAdminSessions] = useState(ADMIN_SESSIONS);
  const [pendingEmergencyAction, setPendingEmergencyAction] = useState(null);

  const updatePolicy = (policyKey, policyValue) => setSecurityPolicy((current) => ({ ...current, [policyKey]: policyValue }));
  const savePolicy = () => { recordAuditEvent("Updated security policy", "Platform"); toast.success("Security policy saved (demo)"); };
  const addIpRange = (event) => {
    event.preventDefault();
    if (!/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(newIpRange.trim())) return toast.error("Enter an IPv4 address or range, like 41.215.160.0/24");
    setAllowedIpRanges((current) => [...current, newIpRange.trim()]);
    recordAuditEvent("Allowed IP range", newIpRange.trim());
    setNewIpRange("");
  };
  const revokeSession = (session) => {
    setAdminSessions((current) => current.filter((existingSession) => existingSession.id !== session.id));
    recordAuditEvent("Signed out admin session", session.admin);
    toast.success(`${session.admin} has been signed out (demo)`);
  };

  const EMERGENCY_ACTIONS = {
    revokeKeys: { title: "Revoke every customer API key?", message: "Every integration on the platform stops working until customers create new keys. Use this only if keys may have leaked.", confirmLabel: "Revoke all keys", auditAction: "Revoked all customer API keys" },
    signOutEveryone: { title: "Sign out every user?", message: "Every customer and admin session ends now, including yours. Everyone has to sign in again.", confirmLabel: "Sign everyone out", auditAction: "Signed out all users" },
    rotateSecrets: { title: "Rotate platform signing secrets?", message: "Webhook signatures and session tokens get new secrets. Customers who verify webhook signatures must update their secret.", confirmLabel: "Rotate secrets", auditAction: "Rotated platform secrets" },
  };

  return (
    <>
      <PageHeader title="Platform security" subtitle="Who can get in, from where, and what to do in an emergency." />
      {DEMO}
      <SettingsSection title="Sign-in rules" description="Applied the next time each person signs in." footer={<Button size="sm" onClick={savePolicy}>Save changes</Button>}>
        <div className="space-y-5">
          {[["requireAdminTwoFactor", "Require two-factor sign-in for admins", "Strongly recommended. Admin accounts control the whole platform."], ["requireCustomerTwoFactor", "Require two-factor sign-in for customers", "Customers without it set up are asked to add it at next sign-in."]].map(([policyKey, policyTitle, policyDescription]) => (
            <div key={policyKey} className="flex items-center justify-between gap-6">
              <div><p className="text-sm font-medium text-navy-900">{policyTitle}</p><p className="mt-0.5 text-[13px] text-navy-500">{policyDescription}</p></div>
              <Toggle checked={securityPolicy[policyKey]} onChange={(isEnabled) => updatePolicy(policyKey, isEnabled)} label={policyTitle} />
            </div>
          ))}
          <div className="grid gap-4 border-t border-line-soft pt-5 sm:grid-cols-2">
            <Field label="Sign out idle admins after">
              <Select value={securityPolicy.sessionTimeoutMinutes} onChange={(event) => updatePolicy("sessionTimeoutMinutes", event.target.value)}>
                {[["15", "15 minutes"], ["30", "30 minutes"], ["60", "1 hour"], ["240", "4 hours"]].map(([minutes, timeoutLabel]) => <option key={minutes} value={minutes}>{timeoutLabel}</option>)}
              </Select>
            </Field>
            <Field label="Minimum password length">
              <Select value={securityPolicy.minimumPasswordLength} onChange={(event) => updatePolicy("minimumPasswordLength", event.target.value)}>
                {["8", "10", "12", "16"].map((characterCount) => <option key={characterCount} value={characterCount}>{characterCount} characters</option>)}
              </Select>
            </Field>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Admin access by IP address" description="Admins can only sign in from these networks. Customers are not affected.">
        <div className="flex items-center justify-between gap-6">
          <div><p className="text-sm font-medium text-navy-900">Only allow listed networks</p><p className="mt-0.5 text-[13px] text-navy-500">Turning this off lets admins sign in from anywhere.</p></div>
          <Toggle checked={securityPolicy.enforceIpAllowlist} onChange={(isEnabled) => { updatePolicy("enforceIpAllowlist", isEnabled); recordAuditEvent(isEnabled ? "Turned on IP allowlist" : "Turned off IP allowlist", "Admin access"); }} label="Only allow listed networks" />
        </div>
        <form onSubmit={addIpRange} className="mt-5 flex gap-2">
          <Input value={newIpRange} onChange={(event) => setNewIpRange(event.target.value)} placeholder="41.215.160.0/24" aria-label="IP address or range" className="font-mono" />
          <Button type="submit" variant="outline" icon={Plus}>Add</Button>
        </form>
        <ul className="mt-4 divide-y divide-line-soft rounded-xl border border-line">
          {allowedIpRanges.map((ipRange) => (
            <li key={ipRange} className="flex items-center justify-between px-4 py-2.5">
              <span className="flex items-center gap-2.5 font-mono text-[13px] text-navy-800"><Globe2 size={14} className="text-navy-400" />{ipRange}</span>
              <button aria-label={`Remove ${ipRange}`} onClick={() => { setAllowedIpRanges((current) => current.filter((existingRange) => existingRange !== ipRange)); recordAuditEvent("Removed allowed IP range", ipRange); }}
                className="rounded p-1 text-navy-400 transition hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      </SettingsSection>

      <SettingsSection title="Admins signed in now" description="Sign out any session you don't recognise." flush>
        <ul className="divide-y divide-line-soft">
          {adminSessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-4 px-6 py-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-sunken text-navy-600"><Monitor size={17} /></span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-navy-900">{session.admin}{session.isCurrent && <Badge tone="green">This device</Badge>}</p>
                  <p className="truncate text-[13px] text-navy-500">{session.device}<span className="mx-1.5 text-navy-300">/</span><span className="font-mono text-[12px]">{session.ip}</span><span className="mx-1.5 text-navy-300">/</span>{session.isCurrent ? "Active now" : relTime(session.lastSeen)}</p>
                </div>
              </div>
              {!session.isCurrent && <Button size="sm" variant="ghost" icon={LogOut} onClick={() => revokeSession(session)}>Sign out</Button>}
            </li>
          ))}
        </ul>
      </SettingsSection>

      <SettingsSection title="Emergency actions" description="For a suspected breach. Each one takes effect immediately and is recorded in the audit log." flush>
        <ul className="divide-y divide-line-soft">
          {Object.entries(EMERGENCY_ACTIONS).map(([actionKey, emergencyAction]) => (
            <li key={actionKey} className="flex items-center justify-between gap-6 px-6 py-4">
              <div><p className="text-sm font-medium text-navy-900">{emergencyAction.confirmLabel}</p><p className="mt-0.5 text-[13px] text-navy-500">{emergencyAction.message.split(".")[0]}.</p></div>
              <Button size="sm" variant="outline" className="shrink-0 text-red-700 hover:border-red-200 hover:bg-red-50" onClick={() => setPendingEmergencyAction(actionKey)}>{emergencyAction.confirmLabel}</Button>
            </li>
          ))}
        </ul>
      </SettingsSection>
      <Confirm danger open={!!pendingEmergencyAction} onClose={() => setPendingEmergencyAction(null)}
        title={EMERGENCY_ACTIONS[pendingEmergencyAction]?.title} message={EMERGENCY_ACTIONS[pendingEmergencyAction]?.message}
        confirmLabel={EMERGENCY_ACTIONS[pendingEmergencyAction]?.confirmLabel}
        onConfirm={() => { recordAuditEvent(EMERGENCY_ACTIONS[pendingEmergencyAction].auditAction, "Platform"); toast.success(`${EMERGENCY_ACTIONS[pendingEmergencyAction].auditAction} (demo)`); }} />
    </>
  );
}

/* ---------- Announcements ---------- */

const SEVERITY_PREVIEW_CLASSES = {
  info: "border-brand-200 bg-brand-50 text-brand-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

export function AdminAnnouncements() {
  const toast = useToast();
  const { announcement, publishAnnouncement, withdrawAnnouncement } = usePlatformControls();
  const [announcementForm, setAnnouncementForm] = useState({ title: "", message: "", severity: "info", audience: "All customers" });
  const updateField = (fieldName) => (event) => setAnnouncementForm((current) => ({ ...current, [fieldName]: event.target.value }));

  const publish = () => {
    if (!announcementForm.title.trim() || !announcementForm.message.trim()) return toast.error("Add a title and a message");
    publishAnnouncement(announcementForm);
    toast.success("Announcement is live for customers");
    setAnnouncementForm({ title: "", message: "", severity: "info", audience: "All customers" });
  };
  const previewTitle = announcementForm.title || "Your title";
  const previewMessage = announcementForm.message || "Your message appears here, at the top of every page in the customer app.";

  return (
    <>
      <PageHeader title="Announcements" subtitle="Put a notice at the top of every page in the customer app: maintenance, incidents, policy changes." />
      {DEMO}
      {announcement && (
        <Card className="mb-6 overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[12.5px] font-medium text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" />Live now, published {relTime(announcement.publishedAt)}</p>
              <p className="mt-1.5 font-medium text-navy-900">{announcement.title}</p>
              <p className="text-sm text-navy-600">{announcement.message}</p>
            </div>
            <Button variant="outline" icon={X} onClick={() => { withdrawAnnouncement(); toast.success("Announcement withdrawn"); }}>Withdraw</Button>
          </div>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader title="New announcement" subtitle={announcement ? "Publishing replaces the one that is live now." : undefined} />
          <CardBody className="space-y-4">
            <Field label="Title" required><Input value={announcementForm.title} onChange={updateField("title")} placeholder="Scheduled maintenance on Sunday" maxLength={80} /></Field>
            <Field label="Message" required hint={`${announcementForm.message.length} of 240 characters`}><Textarea rows={3} value={announcementForm.message} onChange={updateField("message")} maxLength={240} placeholder="Sending will pause from 02:00 to 03:00 GMT. Scheduled campaigns will go out afterwards." /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type"><Select value={announcementForm.severity} onChange={updateField("severity")}><option value="info">Information</option><option value="warning">Warning</option><option value="success">Resolved</option></Select></Field>
              <Field label="Shown to"><Select value={announcementForm.audience} onChange={updateField("audience")}>{["All customers", "Business and Platinum plans", "Customers with API access"].map((audienceName) => <option key={audienceName}>{audienceName}</option>)}</Select></Field>
            </div>
          </CardBody>
          <div className="flex justify-end border-t border-line bg-surface-muted/60 px-5 py-3.5"><Button icon={Radio} onClick={publish}>Publish to customers</Button></div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Preview" subtitle="How customers will see it" />
            <CardBody>
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="flex h-9 items-center gap-1.5 border-b border-line bg-surface-muted px-3"><span className="h-2 w-2 rounded-full bg-navy-200" /><span className="h-2 w-2 rounded-full bg-navy-200" /><span className="h-2 w-2 rounded-full bg-navy-200" /></div>
                <div className={cn("border-b px-4 py-2.5 text-[13px]", SEVERITY_PREVIEW_CLASSES[announcementForm.severity])}><strong className="font-semibold">{previewTitle}.</strong> {previewMessage}</div>
                <div className="space-y-2 p-4"><div className="h-3 w-1/3 rounded bg-surface-sunken" /><div className="h-3 w-2/3 rounded bg-surface-sunken" /><div className="h-16 rounded-lg bg-surface-muted" /></div>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Earlier announcements" />
            <ul className="divide-y divide-line-soft border-t border-line">
              {ANNOUNCEMENT_HISTORY.map((pastAnnouncement) => (
                <li key={pastAnnouncement.id} className="px-5 py-3">
                  <p className="text-sm font-medium text-navy-900">{pastAnnouncement.title}</p>
                  <p className="text-[12.5px] text-navy-500">{pastAnnouncement.audience}<span className="mx-1.5 text-navy-300">/</span>{fmtDate(pastAnnouncement.publishedAt)}<span className="mx-1.5 text-navy-300">/</span><span className="font-mono text-[11.5px]">{pastAnnouncement.publishedBy}</span></p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

/* ---------- Roles and permissions ---------- */

export function AdminRoles() {
  const toast = useToast();
  const { recordAuditEvent } = usePlatformControls();
  const [roles, setRoles] = useState(ADMIN_ROLES);
  const permissionGroups = [...new Set(ADMIN_PERMISSIONS.map((permission) => permission.group))];

  const togglePermission = (role, permissionId) => {
    if (role.id === "super") return toast.info("Super Admin always has every permission");
    const hasPermission = role.permissions.includes(permissionId);
    setRoles((current) => current.map((existingRole) => existingRole.id !== role.id ? existingRole : {
      ...existingRole,
      permissions: hasPermission ? existingRole.permissions.filter((id) => id !== permissionId) : [...existingRole.permissions, permissionId],
    }));
    recordAuditEvent(hasPermission ? "Removed permission" : "Granted permission", `${role.name}: ${permissionId}`);
  };

  return (
    <>
      <PageHeader title="Roles and permissions" subtitle="What each kind of admin is allowed to do. Changes apply to everyone with that role straight away."
        actions={<Button icon={Eye} variant="outline" onClick={() => toast.info("Admins are assigned roles on the Admin users page")}>Who has which role</Button>} />
      {DEMO}
      <Card className="overflow-hidden">
        <div className="nb-scroll overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-muted/70">
                <th className="px-5 py-3 text-[12.5px] font-medium text-navy-500">Permission</th>
                {roles.map((role) => (
                  <th key={role.id} className="px-4 py-3 text-center align-bottom">
                    <p className="text-[13px] font-semibold text-navy-900">{role.name}</p>
                    <p className="mt-0.5 text-[11.5px] font-normal text-navy-500">{role.permissions.length} of {ADMIN_PERMISSIONS.length}</p>
                  </th>
                ))}
              </tr>
            </thead>
            {permissionGroups.map((permissionGroup) => (
              <tbody key={permissionGroup}>
                <tr><td colSpan={roles.length + 1} className="bg-surface-muted/40 px-5 pb-1.5 pt-4 text-[12px] font-semibold text-navy-500">{permissionGroup}</td></tr>
                {ADMIN_PERMISSIONS.filter((permission) => permission.group === permissionGroup).map((permission) => (
                  <tr key={permission.id} className="border-b border-line-soft">
                    <td className="px-5 py-2.5 text-navy-800">{permission.label}</td>
                    {roles.map((role) => {
                      const hasPermission = role.permissions.includes(permission.id);
                      return (
                        <td key={role.id} className="px-4 py-2.5 text-center">
                          <button role="checkbox" aria-checked={hasPermission} aria-label={`${role.name}: ${permission.label}`} onClick={() => togglePermission(role, permission.id)}
                            className={cn("inline-grid h-6 w-6 place-items-center rounded-md border transition",
                              hasPermission ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong bg-white text-transparent hover:border-navy-400",
                              role.id === "super" && "cursor-not-allowed opacity-60")}>
                            <Check size={14} strokeWidth={3} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Card>
      <p className="mt-4 flex items-center gap-2 text-[13px] text-navy-500"><KeyRound size={14} /> Super Admin can't be narrowed, so there is always someone who can undo a mistake.</p>
    </>
  );
}


