import { useState } from "react";
import { Link } from "react-router-dom";
import {
  KeyRound, BookOpen, ScrollText, Webhook, Plus, Copy, Trash2, Activity,
  CheckCircle2, XCircle, Eye, EyeOff, Zap, RefreshCw, ArrowRight,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import DataTable from "../../components/ui/DataTable";
import { Field, Input, Select } from "../../components/ui/Field";
import DemoNotice from "../../components/ui/DemoNotice";
import { useToast } from "../../components/ui/Toast.jsx";
import { fmtDate, relTime } from "../../lib/format";
import { API_KEYS, API_LOGS, WEBHOOKS } from "../../data/mock";

const DEMO_NOTE = <DemoNotice>Illustrative API. Endpoints, keys and logs here are not connected to a live backend.</DemoNotice>;

const HTTP_METHOD_CLASSES = {
  GET: "bg-surface-sunken text-navy-700",
  POST: "bg-brand-50 text-brand-700",
  DELETE: "bg-red-50 text-red-700",
};

function HttpMethodTag({ method }) {
  return (
    <span className={`inline-flex w-14 justify-center rounded-md py-0.5 font-mono text-[11px] font-semibold ${HTTP_METHOD_CLASSES[method] || HTTP_METHOD_CLASSES.GET}`}>{method}</span>
  );
}

function statusCodeClass(statusCode) {
  if (statusCode < 300) return "text-emerald-700";
  if (statusCode < 500) return "text-amber-700";
  return "text-red-700";
}

function StatusCode({ code }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[12.5px] font-semibold ${statusCodeClass(+code)}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />{code}
    </span>
  );
}

function CodeBlock({ children, className = "" }) {
  return <pre className={`nb-scroll-night overflow-x-auto bg-night p-5 font-mono text-[12.5px] leading-relaxed text-white/85 ${className}`}>{children}</pre>;
}

export function Developers() {
  return (
    <>
      <PageHeader title="API overview" subtitle="Everything you need to integrate Nexbridge Connect."
        actions={<Button as={Link} to="/app/api-docs" icon={BookOpen}>Read docs</Button>} />
      {DEMO_NOTE}
      <StatGroup columns={4} className="mb-6">
        <StatCard label="Requests (24h)" value="48,210" icon={Activity} tone="brand" trend={5.2} />
        <StatCard label="Successful" value="97.6%" icon={CheckCircle2} tone="green" trend={0.4} />
        <StatCard label="Failed" value="1,174" icon={XCircle} tone="red" trend={-1.1} />
        <StatCard label="Average latency" value="182 ms" icon={Zap} tone="amber" />
      </StatGroup>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Service status" subtitle="Simulated for this demo" />
            <ul className="divide-y divide-line-soft border-t border-line-soft">
              {[["SMS API", "Operational"], ["Delivery webhooks", "Operational"], ["Dashboard API", "Operational"], ["Reporting", "Degraded"]].map(([serviceName, serviceState]) => (
                <li key={serviceName} className="flex items-center justify-between px-5 py-3">
                  <span className="text-sm font-medium text-navy-900">{serviceName}</span>
                  <span className={`inline-flex items-center gap-2 text-[13px] font-medium ${serviceState === "Operational" ? "text-emerald-700" : "text-amber-700"}`}>
                    <span className={`h-2 w-2 rounded-full ${serviceState === "Operational" ? "bg-emerald-500" : "bg-amber-500"}`} />{serviceState}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Recent API activity" action={<Button as={Link} to="/app/api-logs" size="sm" variant="ghost">View logs</Button>} />
            <ul className="divide-y divide-line-soft border-t border-line-soft">
              {API_LOGS.slice(0, 5).map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <HttpMethodTag method={l.method} />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-navy-800">{l.endpoint}</span>
                  <StatusCode code={l.status} />
                  <span className="w-16 text-right font-mono text-xs text-navy-500">{l.ms} ms</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader title="Build with the API" />
          <ul className="divide-y divide-line-soft border-t border-line-soft">
            {[
              { to: "/app/api-keys", icon: KeyRound, title: "API keys", description: "Create and revoke secret keys" },
              { to: "/app/api-docs", icon: BookOpen, title: "Documentation", description: "Endpoints and code examples" },
              { to: "/app/api-logs", icon: ScrollText, title: "API logs", description: "Inspect recent requests" },
              { to: "/app/webhooks", icon: Webhook, title: "Webhooks", description: "Get delivery callbacks" },
            ].map((resource) => (
              <li key={resource.to}>
                <Link to={resource.to} className="group flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-surface-muted">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-night text-gold-300"><resource.icon size={17} /></span>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium text-navy-900">{resource.title}</p><p className="text-[12.5px] text-navy-500">{resource.description}</p></div>
                  <ArrowRight size={15} className="text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-navy-700" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

export function ApiKeys() {
  const toast = useToast();
  const [keys, setKeys] = useState(API_KEYS);
  const [open, setOpen] = useState(false);
  const [revoke, setRevoke] = useState(null);
  const [reveal, setReveal] = useState(false);
  const [name, setName] = useState("");
  const [created, setCreated] = useState(null);

  const create = () => {
    if (!name.trim()) return toast.error("Give the key a name");
    const secret = `nxb_live_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`.slice(0, 36);
    setCreated(secret);
    setKeys((k) => [{ id: `k${Date.now()}`, name, prefix: "nxb_live_", masked: `nxb_live_••••••••••••${secret.slice(-4)}`, status: "active", created: new Date().toISOString(), lastUsed: null, scope: "Full access" }, ...k]);
    toast.success("API key created");
  };
  const columns = [
    { key: "name", header: "Name", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="font-mono text-xs text-navy-600">{r.masked}</p></div> },
    { key: "scope", header: "Scope", render: (r) => <Badge tone="navy">{r.scope}</Badge> },
    { key: "created", header: "Created", render: (r) => <span className="text-navy-600">{fmtDate(r.created)}</span> },
    { key: "lastUsed", header: "Last used", render: (r) => <span className="text-navy-600">{r.lastUsed ? relTime(r.lastUsed) : "Never"}</span> },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.status === "active"
      ? <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRevoke(r)}>Revoke</Button>
      : <span className="text-xs text-navy-500">Revoked</span> },
  ];
  return (
    <>
      <PageHeader title="API keys" subtitle="Authenticate API requests with secret keys."
        actions={<Button icon={Plus} onClick={() => { setOpen(true); setName(""); setCreated(null); }}>Create key</Button>} />
      {DEMO_NOTE}
      <DataTable columns={columns} rows={keys} searchable={false} emptyIcon={KeyRound} />

      <Modal open={open} onClose={() => setOpen(false)} title={created ? "API key created" : "Create API key"}
        footer={created
          ? <Button onClick={() => setOpen(false)}>Done</Button>
          : <><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={create}>Create key</Button></>}>
        {created ? (
          <div className="space-y-3">
            <p className="text-sm text-navy-700">Copy your secret key now. For security it won&apos;t be shown again.</p>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted p-3">
              <code className="flex-1 break-all font-mono text-xs text-navy-900">{reveal ? created : created.replace(/.(?=.{4})/g, "•")}</code>
              <button aria-label="Toggle visibility" onClick={() => setReveal((r) => !r)} className="text-navy-500 hover:text-navy-700">{reveal ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              <button aria-label="Copy key" onClick={() => { navigator.clipboard?.writeText(created); toast.success("Copied"); }} className="text-navy-500 hover:text-navy-700"><Copy size={16} /></button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label="Key name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Production server" /></Field>
            <Field label="Scope"><Select><option>Full access</option><option>Send + read</option><option>Send only</option><option>Read only</option></Select></Field>
          </div>
        )}
      </Modal>
      <Confirm open={!!revoke} onClose={() => setRevoke(null)} danger title="Revoke API key" confirmLabel="Revoke key"
        message={`Revoke "${revoke?.name}"? Any integration using this key will immediately stop working.`}
        onConfirm={() => { setKeys((k) => k.map((x) => x.id === revoke.id ? { ...x, status: "revoked" } : x)); toast.success("API key revoked"); }} />
    </>
  );
}

const SNIPPETS = {
  cURL: `curl https://api.nexbridge.tech/v1/sms/send \\
  -H "Authorization: Bearer nxb_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "+233201234567",
    "from": "HORIZON",
    "message": "Your OTP is 48213"
  }'`,
  JavaScript: `const res = await fetch("https://api.nexbridge.tech/v1/sms/send", {
  method: "POST",
  headers: {
    Authorization: "Bearer nxb_live_...",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    to: "+233201234567",
    from: "HORIZON",
    message: "Your OTP is 48213",
  }),
});
const data = await res.json();
console.log(data.message_id);`,
  PHP: `<?php
$ch = curl_init("https://api.nexbridge.tech/v1/sms/send");
curl_setopt_array($ch, [
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_POST => true,
  CURLOPT_HTTPHEADER => [
    "Authorization: Bearer nxb_live_...",
    "Content-Type: application/json",
  ],
  CURLOPT_POSTFIELDS => json_encode([
    "to" => "+233201234567",
    "from" => "HORIZON",
    "message" => "Your OTP is 48213",
  ]),
]);
$response = curl_exec($ch);
echo $response;`,
  Python: `import requests

res = requests.post(
    "https://api.nexbridge.tech/v1/sms/send",
    headers={"Authorization": "Bearer nxb_live_..."},
    json={
        "to": "+233201234567",
        "from": "HORIZON",
        "message": "Your OTP is 48213",
    },
)
print(res.json()["message_id"])`,
};

const ERRORS = [
  ["200", "OK", "Request succeeded."],
  ["201", "Created", "Message accepted and queued."],
  ["400", "Bad Request", "Missing or invalid parameters."],
  ["401", "Unauthorized", "API key is missing or invalid."],
  ["402", "Payment Required", "Insufficient SMS credits."],
  ["422", "Unprocessable", "Sender ID not approved or invalid recipient."],
  ["429", "Too Many Requests", "Rate limit exceeded."],
  ["500", "Server Error", "Something went wrong on our side."],
];

export function ApiDocs() {
  const toast = useToast();
  const [lang, setLang] = useState("cURL");
  const [section, setSection] = useState("send");
  return (
    <>
      <PageHeader title="API documentation" subtitle="Reference and examples for the Nexbridge Connect API." />
      {DEMO_NOTE}
      <div className="grid gap-5 lg:grid-cols-4">
        <nav aria-label="API reference" className="nb-scroll -mx-4 flex h-fit gap-1 overflow-x-auto px-4 pb-1 lg:sticky lg:top-24 lg:col-span-1 lg:mx-0 lg:block lg:overflow-visible lg:px-0 lg:pb-0">
          <p className="mb-2 hidden px-3 text-[12.5px] font-medium text-navy-500 lg:block">Reference</p>
          {[["auth", "Authentication"], ["send", "Send SMS"], ["bulk", "Send bulk SMS"], ["status", "Delivery status"], ["balance", "Check balance"], ["errors", "Error codes"]].map(([sectionId, sectionLabel]) => (
            <button key={sectionId} onClick={() => setSection(sectionId)} aria-current={section === sectionId ? "page" : undefined}
              className={`relative block shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition lg:w-full ${section === sectionId ? "bg-white text-navy-900 shadow-card ring-1 ring-line" : "text-navy-600 hover:bg-surface-sunken hover:text-navy-900"}`}>
              {section === sectionId && <span className="absolute inset-y-2 left-0 hidden w-0.5 rounded-full bg-gold-400 lg:block" />}
              {sectionLabel}
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-5 lg:col-span-3">
          {section === "auth" && (
            <Card><CardHeader title="Authentication" /><CardBody className="space-y-3 text-sm text-navy-700">
              <p>Authenticate every request with your secret API key in the <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono text-xs">Authorization</code> header as a Bearer token.</p>
              <div className="rounded-lg bg-night p-4 font-mono text-xs text-white/85">Authorization: Bearer nxb_live_...</div>
              <p>Keep keys secret and server-side. Manage them from the <Link to="/app/api-keys" className="font-medium text-brand-700 underline decoration-brand-200 underline-offset-2">API keys</Link> page.</p>
            </CardBody></Card>
          )}

          {(section === "send" || section === "bulk") && (
            <>
              <Card>
                <CardHeader title={section === "send" ? "Send a single SMS" : "Send bulk SMS"}
                  subtitle={<span className="font-mono">{section === "send" ? "/v1/sms/send" : "/v1/sms/bulk"}</span>} action={<HttpMethodTag method="POST" />} />
                <CardBody>
                  <p className="mb-3 text-sm text-navy-700">
                    {section === "send"
                      ? "Send a message to a single recipient."
                      : "Send the same message to many recipients or contact groups in one request."}
                  </p>
                  <table className="w-full text-left text-sm">
                    <thead><tr className="border-b border-line text-[12.5px] font-medium text-navy-500"><th className="py-2 font-medium">Field</th><th className="font-medium">Type</th><th className="font-medium">Description</th></tr></thead>
                    <tbody className="divide-y divide-line-soft">
                      {(section === "send"
                        ? [["to", "string", "Recipient in E.164 format"], ["from", "string", "Approved sender ID"], ["message", "string", "Message body"], ["unicode", "boolean", "Optional. Force Unicode encoding"]]
                        : [["to", "array", "Array of recipient numbers"], ["groups", "array", "Optional contact group IDs"], ["from", "string", "Approved sender ID"], ["message", "string", "Supports {variables}"]]
                      ).map(([f, t, d]) => (
                        <tr key={f}><td className="py-2.5 pr-4 font-mono text-xs font-medium text-brand-700">{f}</td><td className="pr-4 font-mono text-xs text-navy-500">{t}</td><td className="text-navy-700">{d}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Request" action={
                  <div className="flex gap-1">{Object.keys(SNIPPETS).map((l) => (
                    <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${lang === l ? "bg-night text-white" : "text-navy-600 hover:bg-surface-sunken"}`}>{l}</button>
                  ))}</div>} />
                <div className="relative">
                  <button aria-label="Copy code" onClick={() => { navigator.clipboard?.writeText(SNIPPETS[lang]); toast.success("Copied"); }} className="absolute right-3 top-3 rounded-lg bg-white/10 p-1.5 text-white/70 transition hover:bg-white/20 hover:text-white"><Copy size={14} /></button>
                  <CodeBlock className="rounded-b-2xl">{SNIPPETS[lang]}</CodeBlock>
                </div>
              </Card>
              <Card>
                <CardHeader title="Response" action={<StatusCode code="200" />} />
                <CodeBlock className="rounded-b-2xl">{`{
  "status": "success",
  "message_id": "msg_a91f3c22",
  "to": "+233201234567",
  "segments": 1,
  "credits_used": 1,
  "status_url": "/v1/sms/status/msg_a91f3c22"
}`}</CodeBlock>
              </Card>
            </>
          )}

          {section === "status" && (
            <Card><CardHeader title="Check delivery status" subtitle={<span className="font-mono">/v1/sms/status/{"{message_id}"}</span>} action={<HttpMethodTag method="GET" />} />
              <CodeBlock className="rounded-b-2xl">{`{
  "message_id": "msg_a91f3c22",
  "status": "delivered",
  "delivered_at": "2026-11-18T09:42:11Z"
}`}</CodeBlock>
            </Card>
          )}

          {section === "balance" && (
            <Card><CardHeader title="Check balance" subtitle={<span className="font-mono">/v1/balance</span>} action={<HttpMethodTag method="GET" />} />
              <CodeBlock className="rounded-b-2xl">{`{
  "credits": 48250,
  "plan": "Business"
}`}</CodeBlock>
            </Card>
          )}

          {section === "errors" && (
            <Card><CardHeader title="Error codes" subtitle="Standard HTTP status codes" />
              <ul className="divide-y divide-line-soft border-t border-line-soft">
                {ERRORS.map(([code, name, desc]) => (
                  <li key={code} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
                    <span className="w-14"><StatusCode code={code} /></span>
                    <span className="text-sm font-medium text-navy-900 sm:w-40">{name}</span>
                    <span className="flex-1 text-sm text-navy-600">{desc}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export function ApiLogs() {
  const columns = [
    { key: "method", header: "Method", render: (r) => <HttpMethodTag method={r.method} /> },
    { key: "endpoint", header: "Endpoint", render: (r) => <span className="font-mono text-xs text-navy-800">{r.endpoint}</span> },
    { key: "status", header: "Status", render: (r) => <StatusCode code={r.status} /> },
    { key: "ms", header: "Latency", align: "right", render: (r) => <span className="font-mono text-xs text-navy-700">{r.ms} ms</span> },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-xs text-navy-600">{r.ip}</span> },
    { key: "time", header: "Time", render: (r) => <span className="text-navy-600">{relTime(r.time)}</span> },
  ];
  return (
    <>
      <PageHeader title="API logs" subtitle="Inspect recent API requests to your account." />
      {DEMO_NOTE}
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Requests logged" value={API_LOGS.length} icon={ScrollText} tone="brand" />
        <StatCard label="Success rate" value={`${Math.round((API_LOGS.filter((l) => l.status < 300).length / API_LOGS.length) * 100)}%`} icon={CheckCircle2} tone="green" />
        <StatCard label="Errors" value={API_LOGS.filter((l) => l.status >= 400).length} icon={XCircle} tone="red" />
      </StatGroup>
      <DataTable columns={columns} rows={API_LOGS} pageSize={12} searchKeys={["endpoint", "method", "ip"]} emptyIcon={ScrollText} />
    </>
  );
}

export function Webhooks() {
  const toast = useToast();
  const [hooks, setHooks] = useState(WEBHOOKS);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ event: "message.delivered", url: "" });
  const add = () => {
    if (!/^https?:\/\//.test(form.url)) return toast.error("Enter a valid HTTPS URL");
    setHooks((h) => [{ id: `w${Date.now()}`, status: "active", lastDelivery: null, ...form }, ...h]);
    toast.success("Webhook added"); setOpen(false); setForm({ event: "message.delivered", url: "" });
  };
  return (
    <>
      <PageHeader title="Webhooks" subtitle="Receive real-time event callbacks at your endpoints."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>Add webhook</Button>} />
      {DEMO_NOTE}
      <Card>
        <ul className="divide-y divide-line-soft">
          {hooks.map((h) => (
            <li key={h.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-night text-gold-300"><Webhook size={17} /></span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5"><span className="font-mono text-[13px] font-semibold text-navy-900">{h.event}</span><Badge status={h.status === "active" ? "active" : "pending"}>{h.status}</Badge></div>
                  <p className="mt-0.5 truncate font-mono text-xs text-navy-500">{h.url}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="mr-2 text-[12.5px] text-navy-500">{h.lastDelivery ? `Last delivery ${relTime(h.lastDelivery)}` : "No deliveries yet"}</span>
                <Button size="sm" variant="outline" icon={RefreshCw} onClick={() => toast.info("Test event sent (demo)")}>Send test</Button>
                <Button size="sm" variant="ghost" aria-label="Remove webhook" icon={Trash2} onClick={() => { setHooks((x) => x.filter((y) => y.id !== h.id)); toast.success("Webhook removed"); }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Add webhook"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={add}>Add webhook</Button></>}>
        <div className="space-y-4">
          <Field label="Event"><Select value={form.event} onChange={(e) => setForm({ ...form, event: e.target.value })}>{["message.delivered", "message.failed", "message.sent", "campaign.completed", "credits.low"].map((e) => <option key={e}>{e}</option>)}</Select></Field>
          <Field label="Endpoint URL" required hint="Must be a public HTTPS endpoint."><Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://api.yoursite.gh/hooks/sms" /></Field>
        </div>
      </Modal>
    </>
  );
}
