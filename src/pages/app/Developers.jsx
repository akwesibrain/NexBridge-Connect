import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Code2, KeyRound, BookOpen, ScrollText, Webhook, Plus, Copy, Trash2, Activity,
  CheckCircle2, XCircle, Clock, Eye, EyeOff, Zap, Info, RefreshCw,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import DataTable from "../../components/ui/DataTable";
import { Field, Input, Select } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { fmtInt, fmtDate, relTime } from "../../lib/format";
import { API_KEYS, API_LOGS, WEBHOOKS } from "../../data/mock";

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

const DEMO_NOTE = null;

export function Developers() {
  const toast = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [stats, setStats] = useState({ activeKeys: 0, totalKeys: 0, totalOrders: 0, recentKeys: [] });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setLoading(false);
      return;
    }
    let alive = true;
    Promise.all([
      supabase.from("api_keys").select("id, name, masked, status, last_used_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("smm_orders").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("sms_orders").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("email_orders").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    ]).then(([kRes, smmRes, smsRes, emailRes]) => {
      if (!alive) return;
      const list = kRes.data || [];
      setStats({
        activeKeys: list.filter((k) => k.status !== "revoked").length,
        totalKeys: list.length,
        totalOrders: (smmRes.count || 0) + (smsRes.count || 0) + (emailRes.count || 0),
        recentKeys: list.slice(0, 5),
      });
      setLoading(false);
    });
    return () => { alive = false; };
  }, [user?.id]);

  const copyEndpoint = () => {
    navigator.clipboard?.writeText(LIVE_V2_URL);
    toast.success("v2 API endpoint copied");
  };

  return (
    <>
      <PageHeader title="API Overview" subtitle="Everything you need to integrate NexBridge Connect."
        actions={<><Button as={Link} to="/app/api-keys" variant="outline" icon={KeyRound}>Manage keys</Button><Button as={Link} to="/app/api-docs" icon={BookOpen}>Read docs</Button></>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active API keys" value={loading ? "…" : fmtInt(stats.activeKeys)} icon={KeyRound} tone="brand" />
        <StatCard label="Total keys issued" value={loading ? "…" : fmtInt(stats.totalKeys)} icon={CheckCircle2} tone="green" />
        <StatCard label="Total orders" value={loading ? "…" : fmtInt(stats.totalOrders)} icon={Activity} tone="navy" />
        <StatCard label="API version" value="v2 · JSON" icon={Zap} tone="amber" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Live v2 endpoint" subtitle="POST form-encoded or JSON with your nxb_live_ API key" action={<Badge tone="green">Operational</Badge>} />
            <CardBody className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted px-3.5 py-2.5">
                <code className="truncate font-mono text-xs text-navy-900">{LIVE_V2_URL}</code>
                <Button size="sm" variant="outline" icon={Copy} onClick={copyEndpoint}>Copy</Button>
              </div>
              <div className="divide-y divide-[#f6f1ea] rounded-xl border border-line">
                {[
                  ["Reseller v2 API (SMM, SMS Numbers, Email)", "Operational"],
                  ["Wallet & Auto-Refund Engine", "Operational"],
                  ["Supabase Auth & API Key Verification", "Operational"],
                  ["TxtConnect Outbound SMS Gateway", "Operational"],
                ].map(([n, s]) => (
                  <div key={n} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-sm font-medium text-navy-900">{n}</span>
                    <Badge status="active">{s}</Badge>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Your API keys" action={<Button as={Link} to="/app/api-keys" size="sm" variant="ghost">Manage all</Button>} />
            {stats.recentKeys.length === 0 ? (
              <CardBody className="py-8 text-center text-sm text-navy-500">
                No API keys generated yet. Create a live <code className="font-mono text-xs">nxb_live_</code> key to start automating orders.
              </CardBody>
            ) : (
              <div className="divide-y divide-[#f6f1ea]">
                {stats.recentKeys.map((k) => (
                  <div key={k.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-navy-900">{k.name || "API Key"}</p>
                      <p className="font-mono text-xs text-navy-500">{k.masked}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-navy-500">{k.last_used_at ? `Used ${relTime(k.last_used_at)}` : "Never used"}</span>
                      <Badge tone={k.status === "revoked" ? "red" : "green"}>{k.status === "revoked" ? "Revoked" : "Active"}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        <div className="space-y-4">
          {[
            { to: "/app/api-keys", icon: KeyRound, t: "API Keys", d: "Create and manage keys" },
            { to: "/app/api-docs", icon: BookOpen, t: "Documentation", d: "Endpoints & examples" },
            { to: "/app/api-logs", icon: ScrollText, t: "API Logs", d: "Inspect requests" },
            { to: "/app/webhooks", icon: Webhook, t: "Webhooks", d: "Delivery callbacks" },
          ].map((c) => (
            <Link key={c.to} to={c.to}><Card className="flex items-center gap-3 p-4 transition hover:border-brand-300 hover:shadow-pop">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600"><c.icon size={19} /></span>
              <div><p className="text-sm font-semibold text-navy-900">{c.t}</p><p className="text-xs text-navy-600">{c.d}</p></div>
            </Card></Link>
          ))}
        </div>
      </div>
    </>
  );
}

export function ApiKeys() {
  const toast = useToast();
  const { user } = useAuth();
  const [keys, setKeys] = useState(API_KEYS);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revoke, setRevoke] = useState(null);
  const [reveal, setReveal] = useState(true);
  const [name, setName] = useState("");
  const [scope, setScope] = useState("Full access");
  const [created, setCreated] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    supabase
      .from("api_keys")
      .select("id, name, prefix, masked, status, scope, last_used_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          toast.error(`Failed to load API keys: ${error.message}`);
        } else if (data) {
          setKeys(
            data.map((r) => ({
              id: r.id,
              name: r.name,
              prefix: r.prefix,
              masked: r.masked,
              status: r.status,
              scope: r.scope,
              created: r.created_at,
              lastUsed: r.last_used_at,
            }))
          );
        }
        setLoading(false);
      });
    return () => { alive = false; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async () => {
    const cleanName = name.trim();
    if (!cleanName) return toast.error("Give the key a name");
    setSaving(true);
    try {
      const secret = generateSecretKey();
      const masked = `nxb_live_••••••••••••${secret.slice(-4)}`;
      if (isSupabaseConfigured && supabase && user?.id) {
        const key_hash = await sha256Hex(secret);
        const { data, error } = await supabase
          .from("api_keys")
          .insert({
            user_id: user.id,
            name: cleanName,
            prefix: "nxb_live_",
            key_hash,
            masked,
            status: "active",
            scope,
          })
          .select("id, name, prefix, masked, status, scope, last_used_at, created_at")
          .single();
        if (error) {
          toast.error(error.message);
          return;
        }
        setKeys((k) => [
          {
            id: data.id,
            name: data.name,
            prefix: data.prefix,
            masked: data.masked,
            status: data.status,
            scope: data.scope,
            created: data.created_at,
            lastUsed: data.last_used_at,
          },
          ...k,
        ]);
      } else {
        setKeys((k) => [
          { id: `k${Date.now()}`, name: cleanName, prefix: "nxb_live_", masked, status: "active", created: new Date().toISOString(), lastUsed: null, scope },
          ...k,
        ]);
      }
      setCreated(secret);
      setReveal(true);
      toast.success("Live API key created");
    } finally {
      setSaving(false);
    }
  };

  const confirmRevoke = async () => {
    if (!revoke) return;
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from("api_keys")
        .update({ status: "revoked" })
        .eq("id", revoke.id);
      if (error) {
        toast.error(error.message);
        return;
      }
    }
    setKeys((k) => k.map((x) => (x.id === revoke.id ? { ...x, status: "revoked" } : x)));
    toast.success("API key revoked");
  };

  const columns = [
    { key: "name", header: "Name", render: (r) => <div><p className="font-medium text-navy-900">{r.name}</p><p className="font-mono text-xs text-navy-600">{r.masked}</p></div> },
    { key: "scope", header: "Scope", render: (r) => <Badge tone="navy">{r.scope}</Badge> },
    { key: "created", header: "Created", render: (r) => fmtDate(r.created) },
    { key: "lastUsed", header: "Last used", render: (r) => r.lastUsed ? relTime(r.lastUsed) : "Never" },
    { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => r.status === "active"
      ? <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRevoke(r)}>Revoke</Button>
      : <span className="text-xs text-navy-500">Revoked</span> },
  ];
  return (
    <>
      <PageHeader title="API Keys" subtitle="Authenticate live Reseller API v2 requests with secret keys."
        actions={<Button icon={Plus} onClick={() => { setOpen(true); setName(""); setScope("Full access"); setCreated(null); }}>Create key</Button>} />
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Live Reseller v2 Endpoint</p>
            <code className="mt-1 block break-all font-mono text-xs font-semibold text-navy-900">{LIVE_V2_URL}</code>
          </div>
          <Button size="sm" variant="outline" icon={Copy} onClick={() => { navigator.clipboard?.writeText(LIVE_V2_URL); toast.success("Endpoint URL copied"); }}>
            Copy URL
          </Button>
        </div>
      </Card>
      <DataTable columns={columns} rows={keys} loading={loading} searchable={false} emptyIcon={KeyRound} emptyTitle="No API keys yet" emptyMessage="Create a key to authenticate POST requests to your live Reseller API v2 endpoint." />

      <Modal open={open} onClose={() => setOpen(false)} title={created ? "API key created" : "Create API key"}
        footer={created
          ? <Button onClick={() => setOpen(false)}>Done</Button>
          : <><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={create} loading={saving}>Create key</Button></>}>
        {created ? (
          <div className="space-y-3">
            <p className="text-sm text-navy-700">Copy your secret key now. Only its SHA-256 hash is stored in the database, so it won&apos;t be shown again.</p>
            <div className="flex items-center gap-2 rounded-lg border border-[#efe7dd] bg-surface-muted p-3">
              <code className="flex-1 break-all font-mono text-xs text-navy-900">{reveal ? created : created.replace(/.(?=.{4})/g, "•")}</code>
              <button aria-label="Toggle visibility" onClick={() => setReveal((r) => !r)} className="text-navy-500 hover:text-navy-700">{reveal ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              <button aria-label="Copy key" onClick={() => { navigator.clipboard?.writeText(created); toast.success("Copied"); }} className="text-navy-500 hover:text-navy-700"><Copy size={16} /></button>
            </div>
            <div className="rounded-lg bg-navy-950 p-3 font-mono text-[11px] text-navy-100">
              <p className="mb-1 text-navy-400"># Quick balance test</p>
              <p className="break-all">curl -X POST {LIVE_V2_URL} -d &quot;key={created}&amp;action=balance&quot;</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label="Key name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Production server" /></Field>
            <Field label="Scope"><Select value={scope} onChange={(e) => setScope(e.target.value)}><option>Full access</option><option>SMM + Verifications</option><option>Read only</option></Select></Field>
          </div>
        )}
      </Modal>
      <Confirm open={!!revoke} onClose={() => setRevoke(null)} danger title="Revoke API key" confirmLabel="Revoke key"
        message={`Revoke "${revoke?.name}"? Any integration using this key will immediately stop working.`}
        onConfirm={confirmRevoke} />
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

/* ─────────────────────────────────────────────────────────────────────────────
 * Reseller API v2 docs (SMM orders / SMS numbers / Email codes).
 * Format: POST https://api.nexbridge.tech/v2, form params `key` + `action`, JSON
 * responses, GHS prices. Errors are `{ "error": "..." }`. Shapes mirror
 * src/services/provider.js.
 * ──────────────────────────────────────────────────────────────────────────── */
const V2_BASE = "https://api.nexbridge.tech/v2";
const V2_KEY = "nxb_live_...";
const EXP = "2026-11-20T12:40:00.000Z";

const SMM_TYPE_PARAMS = [
  ["Default", "link, quantity", "runs, interval (drip-feed, if the service supports it)"],
  ["Package", "link", ""],
  ["Custom Comments", "link, comments", "comments: one per line; quantity = number of lines"],
  ["Custom Comments Package", "link, comments", "one comment per line"],
  ["Mentions", "link, quantity, usernames", "usernames: one per line"],
  ["Mentions with Hashtags", "link, quantity, usernames, hashtags", ""],
  ["Mentions Custom List", "link, usernames", "quantity = number of usernames"],
  ["Mentions Hashtag", "link, quantity, hashtag", ""],
  ["Mentions User Followers", "link, quantity, username", ""],
  ["Mentions Media Likers", "link, quantity, media", "media: URL of the post"],
  ["Comment Likes", "link, quantity, username", "username of the comment author"],
  ["Poll", "link, quantity, answer_number", ""],
  ["Invites from Groups", "link, quantity, groups", "groups: one per line"],
  ["Subscriptions", "username, min, max, posts, delay, expiry", "delay in minutes; expiry as d/m/Y"],
];

const V2 = {
  smm: {
    label: "SMM orders",
    intro: "Buy social-media growth (followers, likes, views, comments…) for Instagram, TikTok, YouTube, Facebook, X, Telegram and Spotify. Prices are your NexBridge prices in GHS and are charged to your cash balance.",
    statuses: [["Pending", "Accepted, not started yet"], ["In progress", "Delivery running"], ["Completed", "Fully delivered"], ["Partial", "Partly delivered; the undelivered part is refunded"], ["Canceled", "Canceled; the remaining amount is refunded"]],
    actions: [
      { id: "services", title: "Service list", action: "services", desc: "All services you can order. rate is the price in GHS per 1000 (per package for Package types).", params: [],
        responses: [{ body: [
          { service: 101, name: "Instagram Followers — Real Mixed [30d refill]", type: "Default", category: "Instagram", rate: "23.13", min: "50", max: "50000", refill: true, cancel: true, dripfeed: true },
          { service: 131, name: "Instagram Custom Comments", type: "Custom Comments", category: "Instagram", rate: "95.00", min: "10", max: "1000", refill: false, cancel: true, dripfeed: false },
        ] }] },
      { id: "add", title: "Add order", action: "add", desc: "Place a new order. Required fields depend on the service type (see the table below).",
        params: [["service", true, "Service ID"], ["link", true, "Link to the page or post"], ["quantity", true, "Quantity to deliver"], ["runs", false, "Drip-feed: number of runs (min 2)"], ["interval", false, "Drip-feed: minutes between runs"]],
        example: { service: 101, link: "https://instagram.com/horizon.gh", quantity: 1000 },
        typeTable: true,
        responses: [{ body: { order: 23501 } }] },
      { id: "status", title: "Order status", action: "status", desc: "Status of a single order. charge is in GHS.", params: [["order", true, "Order ID"]], example: { order: 23501 },
        responses: [{ body: { charge: "0.27819", start_count: "3572", status: "Partial", remains: "157", currency: "GHS" } }] },
      { id: "status-many", title: "Multiple orders status", action: "status", desc: "Status of up to 100 orders in one request, keyed by order ID.", params: [["orders", true, "Order IDs separated by comma (max 100)"]], example: { orders: "1,10,100" },
        responses: [{ body: {
          1: { charge: "0.27819", start_count: "3572", status: "Partial", remains: "157", currency: "GHS" },
          10: { error: "Incorrect order ID" },
          100: { charge: "1.44219", start_count: "234", status: "In progress", remains: "10", currency: "GHS" },
        } }] },
      { id: "refill", title: "Create refill", action: "refill", desc: "Request a refill for a completed order (refill-enabled services only).", params: [["order", true, "Order ID"]], example: { order: 23501 },
        responses: [{ body: { refill: "1" } }] },
      { id: "refill-many", title: "Create multiple refills", action: "refill", desc: "Request refills for up to 100 orders.", params: [["orders", true, "Order IDs separated by comma (max 100)"]], example: { orders: "1,2,3" },
        responses: [{ body: [{ order: 1, refill: 1 }, { order: 2, refill: 2 }, { order: 3, refill: { error: "Incorrect order ID" } }] }] },
      { id: "refill-status", title: "Refill status", action: "refill_status", desc: "Status of a refill: Pending, In progress, Completed or Rejected.", params: [["refill", true, "Refill ID"]], example: { refill: 1 },
        responses: [{ body: { status: "Completed" } }] },
      { id: "refill-status-many", title: "Multiple refill status", action: "refill_status", desc: "Status of up to 100 refills.", params: [["refills", true, "Refill IDs separated by comma (max 100)"]], example: { refills: "1,2,3" },
        responses: [{ body: [{ refill: 1, status: "Completed" }, { refill: 2, status: "Rejected" }, { refill: 3, status: { error: "Refill not found" } }] }] },
      { id: "cancel", title: "Cancel orders", action: "cancel", desc: "Cancel up to 100 orders (cancel-enabled services, Pending or In progress). The undelivered amount is refunded to your balance.", params: [["orders", true, "Order IDs separated by comma (max 100)"]], example: { orders: "9,2" },
        responses: [{ body: [{ order: 9, cancel: { error: "Incorrect order ID" } }, { order: 2, cancel: 1 }] }] },
      { id: "balance", title: "Balance", action: "balance", desc: "Your NexBridge cash balance in GHS.", params: [],
        responses: [{ body: { balance: "350.00000", currency: "GHS" } }] },
    ],
    errors: ["Invalid API key", "Incorrect request", "Incorrect service ID", "Link is required", "Quantity less than minimal 50", "Quantity more than maximal 50000", "Drip-feed is not available for this service", "Not enough funds on balance", "Incorrect order ID", "Maximum 100 orders per request", "Refill is not available for this service", "Cancel is not available for this service"],
    examplesTitle: "Add an order and check its status",
    examples: {
      cURL: `# Place an order
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} \\
  -d action=add \\
  -d service=101 \\
  -d link=https://instagram.com/horizon.gh \\
  -d quantity=1000
# {"order":23501}

# Custom Comments: one comment per line (quantity = line count)
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} \\
  -d action=add \\
  -d service=131 \\
  -d link=https://instagram.com/p/Cx1Ab \\
  --data-urlencode $'comments=Love this!\\nSo clean\\nWhere is this?'

# Check status
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} -d action=status -d order=23501
# {"charge":"0.27819","start_count":"3572","status":"In progress","remains":"157","currency":"GHS"}`,
      PHP: `<?php
function nxb(array $params) {
  $ch = curl_init("${V2_BASE}");
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => http_build_query(array_merge(["key" => "${V2_KEY}"], $params)),
  ]);
  $res = json_decode(curl_exec($ch), true);
  curl_close($ch);
  return $res;
}

$add = nxb([
  "action"   => "add",
  "service"  => 101,
  "link"     => "https://instagram.com/horizon.gh",
  "quantity" => 1000,
]);
if (isset($add["error"])) die("Order failed: " . $add["error"]);
echo "Order #" . $add["order"] . " placed\\n";

$status = nxb(["action" => "status", "order" => $add["order"]]);
echo $status["status"] . " · remains " . $status["remains"] . " · charge GHS " . $status["charge"];`,
      JavaScript: `// Run on your server (Node 18+). Never expose your key in the browser.
const API = "${V2_BASE}";
const KEY = process.env.NEXBRIDGE_KEY; // ${V2_KEY}

async function nxb(action, params = {}) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ key: KEY, action, ...params }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

const { order } = await nxb("add", {
  service: 101,
  link: "https://instagram.com/horizon.gh",
  quantity: 1000,
});
const status = await nxb("status", { order });
console.log(order, status.status, status.remains, status.charge);`,
    },
  },

  numbers: {
    label: "SMS numbers",
    intro: "Rent a one-time foreign phone number to receive a verification SMS. Numbers are valid until expires_at. If no SMS arrives the charge is refunded. With auto_retry=1 a failed number is replaced automatically (max 3 tries, never above 1.5× the original price): the old order turns refunded and retry_id points to the new order.",
    statuses: [["waiting", "Number active, waiting for the SMS"], ["received", "SMS received; code and sms are filled"], ["refunded", "No SMS; charge refunded (check retry_id when auto_retry=1)"], ["failed", "Number failed; charge refunded"], ["cancelled", "Cancelled by you; charge refunded"]],
    actions: [
      { id: "sms_services", title: "Services", action: "sms_services", desc: "Sites/apps you can receive codes for, with the lowest price and total stock.", params: [],
        responses: [{ body: [{ service: "tg", name: "Telegram", price_from: "8.13", count: 1234 }, { service: "wa", name: "WhatsApp", price_from: "10.25", count: 860 }] }] },
      { id: "sms_countries", title: "Countries", action: "sms_countries", desc: "Countries for a service, sorted by score (best first).", params: [["service", true, "Service code from sms_services, e.g. tg"]], example: { service: "tg" },
        responses: [{ body: [
          { country: "us", name: "United States", price: "9.40", count: 312, score: 96, success_rate: 94, avg_seconds: 38, best: true },
          { country: "gb", name: "United Kingdom", price: "11.10", count: 140, score: 88, success_rate: 90, avg_seconds: 52, best: false },
        ] }] },
      { id: "sms_buy", title: "Buy number", action: "sms_buy", desc: "Buy a number. The price is charged to your cash balance.",
        params: [["service", true, "Service code, e.g. tg"], ["country", true, "Country code, e.g. us"], ["auto_retry", false, "1 = replace a failed number automatically (max 3 tries, ≤ 1.5× price). Default 0"]],
        example: { service: "tg", country: "us", auto_retry: 1 },
        responses: [{ body: { id: 71101, number: "+12025550147", service: "tg", country: "us", price: "9.40", currency: "GHS", status: "waiting", expires_at: EXP } }] },
      { id: "sms_status", title: "Order status", action: "sms_status", desc: "Poll every 5 s until the status is no longer waiting. If status is refunded and retry_id is set, continue polling the retry_id order.",
        params: [["id", true, "Order ID"]], example: { id: 71101 },
        responses: [
          { label: "Code received", body: { id: 71101, number: "+12025550147", service: "tg", country: "us", status: "received", code: "482913", sms: "Your Telegram verification code is 482913. Do not share it.", retry_id: null, expires_at: EXP } },
          { label: "Auto-retried", body: { id: 71101, number: "+12025550147", service: "tg", country: "us", status: "refunded", code: null, sms: null, retry_id: 71102, expires_at: EXP } },
        ] },
      { id: "sms_status-many", title: "Multiple orders status", action: "sms_status", desc: "Status of several orders, keyed by ID.", params: [["ids", true, "Order IDs separated by comma (max 100)"]], example: { ids: "71101,9" },
        responses: [{ body: {
          71101: { id: 71101, number: "+12025550147", service: "tg", country: "us", status: "waiting", code: null, sms: null, retry_id: null, expires_at: EXP },
          9: { error: "Incorrect order ID" },
        } }] },
      { id: "sms_cancel", title: "Cancel number", action: "sms_cancel", desc: "Cancel a waiting number and refund it. Available 2 minutes after purchase.", params: [["id", true, "Order ID"]], example: { id: 71101 },
        responses: [{ body: { id: 71101, status: "cancelled" } }, { label: "Too early", body: { error: "Cancel is available 2 minutes after purchase" } }] },
    ],
    errors: ["Invalid API key", "Incorrect service", "Incorrect country", "No numbers available", "Not enough funds on balance", "Incorrect order ID", "Cancel is available 2 minutes after purchase", "Order already completed"],
    examplesTitle: "Buy a number and poll for the code (with retry_id handling)",
    examples: {
      cURL: `# 1. Buy a Telegram number in the US with auto-retry
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} \\
  -d action=sms_buy \\
  -d service=tg \\
  -d country=us \\
  -d auto_retry=1
# {"id":71101,"number":"+12025550147","service":"tg","country":"us","price":"9.40","currency":"GHS","status":"waiting","expires_at":"${EXP}"}

# 2. Poll every 5 seconds
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} -d action=sms_status -d id=71101
# waiting  -> keep polling
# received -> use "code"
# refunded with "retry_id":71102 -> poll id=71102 (new number)

# 3. Cancel (after 2 minutes) if you no longer need it
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} -d action=sms_cancel -d id=71101`,
      PHP: `<?php
// nxb() helper: see the SMM orders example
$buy = nxb(["action" => "sms_buy", "service" => "tg", "country" => "us", "auto_retry" => 1]);
if (isset($buy["error"])) die($buy["error"]);
echo "Enter this number in the app: " . $buy["number"] . "\\n";

$id = $buy["id"];
$deadline = strtotime($buy["expires_at"]);

while (time() < $deadline) {
  sleep(5);
  $s = nxb(["action" => "sms_status", "id" => $id]);
  if (isset($s["error"])) die($s["error"]);

  if ($s["status"] === "received") {
    echo "Code: " . $s["code"] . "\\n";
    break;
  }
  if ($s["status"] === "refunded" && !empty($s["retry_id"])) {
    // Auto-retry replaced the number: follow the new order
    $id = $s["retry_id"];
    $next = nxb(["action" => "sms_status", "id" => $id]);
    $deadline = strtotime($next["expires_at"]);
    echo "Number replaced, now use: " . $next["number"] . "\\n";
    continue;
  }
  if ($s["status"] !== "waiting") {
    echo "No code received (" . $s["status"] . "). The charge was refunded.\\n";
    break;
  }
}`,
      JavaScript: `// nxb(action, params) helper: see the SMM orders example
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function receiveCode(service, country) {
  const buy = await nxb("sms_buy", { service, country, auto_retry: 1 });
  console.log("Enter this number in the app:", buy.number);

  let id = buy.id;
  let deadline = Date.parse(buy.expires_at);

  while (Date.now() < deadline) {
    await sleep(5000);
    const s = await nxb("sms_status", { id });

    if (s.status === "received") return s.code;

    if (s.status === "refunded" && s.retry_id) {
      // Auto-retry replaced the number: follow the new order
      id = s.retry_id;
      const next = await nxb("sms_status", { id });
      deadline = Date.parse(next.expires_at);
      console.log("Number replaced, now use:", next.number);
      continue;
    }
    if (s.status !== "waiting") throw new Error("No code (" + s.status + "), charge refunded");
  }
  throw new Error("Number expired");
}

console.log("Code:", await receiveCode("tg", "us"));`,
    },
  },

  email: {
    label: "Email codes",
    intro: "Get a disposable inbox on a real mail domain to receive a verification email from a site (e.g. discord.com). If no email arrives before expires_at the charge is refunded.",
    statuses: [["waiting", "Inbox active, waiting for the email"], ["received", "Email received; code and message are filled"], ["refunded", "No email; charge refunded"], ["cancelled", "Cancelled by you; charge refunded"]],
    actions: [
      { id: "email_domains", title: "Domains", action: "email_domains", desc: "Mail domains available for a site, with price and stock.", params: [["site", true, "Site that will send the code, e.g. discord.com"]], example: { site: "discord.com" },
        responses: [{ body: [{ domain: "gmx.com", price: "2.25", count: 820 }, { domain: "outlook.com", price: "3.10", count: 214 }] }] },
      { id: "email_buy", title: "Buy inbox", action: "email_buy", desc: "Create an inbox. The price is charged to your cash balance.", params: [["site", true, "Site, e.g. discord.com"], ["domain", true, "Domain from email_domains, e.g. gmx.com"]], example: { site: "discord.com", domain: "gmx.com" },
        responses: [{ body: { id: 52101, email: "kofi48213@gmx.com", site: "discord.com", domain: "gmx.com", price: "2.25", currency: "GHS", status: "waiting", expires_at: EXP } }] },
      { id: "email_status", title: "Inbox status", action: "email_status", desc: "Poll every 5 s until the status is no longer waiting.", params: [["id", true, "Order ID"]], example: { id: 52101 },
        responses: [{ body: { id: 52101, email: "kofi48213@gmx.com", site: "discord.com", status: "received", code: "583012", message: "Your discord.com verification code is 583012", expires_at: EXP } }] },
      { id: "email_status-many", title: "Multiple inbox status", action: "email_status", desc: "Status of several inboxes, keyed by ID.", params: [["ids", true, "Order IDs separated by comma (max 100)"]], example: { ids: "52101,9" },
        responses: [{ body: {
          52101: { id: 52101, email: "kofi48213@gmx.com", site: "discord.com", status: "waiting", code: null, message: null, expires_at: EXP },
          9: { error: "Incorrect order ID" },
        } }] },
      { id: "email_cancel", title: "Cancel inbox", action: "email_cancel", desc: "Cancel a waiting inbox and refund it. Available 2 minutes after purchase.", params: [["id", true, "Order ID"]], example: { id: 52101 },
        responses: [{ body: { id: 52101, status: "cancelled" } }] },
    ],
    errors: ["Invalid API key", "Site is required", "Incorrect domain", "No emails available", "Not enough funds on balance", "Incorrect order ID", "Cancel is available 2 minutes after purchase", "Order already completed"],
    examplesTitle: "Buy an inbox and poll for the code",
    examples: {
      cURL: `# 1. Domains for discord.com
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} -d action=email_domains -d site=discord.com

# 2. Buy an inbox
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} \\
  -d action=email_buy \\
  -d site=discord.com \\
  -d domain=gmx.com
# {"id":52101,"email":"kofi48213@gmx.com","site":"discord.com","domain":"gmx.com","price":"2.25","currency":"GHS","status":"waiting","expires_at":"${EXP}"}

# 3. Poll every 5 seconds until status is "received"
curl -X POST ${V2_BASE} \\
  -d key=${V2_KEY} -d action=email_status -d id=52101`,
      PHP: `<?php
// nxb() helper: see the SMM orders example
$buy = nxb(["action" => "email_buy", "site" => "discord.com", "domain" => "gmx.com"]);
if (isset($buy["error"])) die($buy["error"]);
echo "Sign up with: " . $buy["email"] . "\\n";

$deadline = strtotime($buy["expires_at"]);
while (time() < $deadline) {
  sleep(5);
  $s = nxb(["action" => "email_status", "id" => $buy["id"]]);
  if (isset($s["error"])) die($s["error"]);
  if ($s["status"] === "received") { echo "Code: " . $s["code"] . "\\n"; break; }
  if ($s["status"] !== "waiting") { echo "No email (" . $s["status"] . "), refunded\\n"; break; }
}`,
      JavaScript: `// nxb(action, params) helper: see the SMM orders example
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const buy = await nxb("email_buy", { site: "discord.com", domain: "gmx.com" });
console.log("Sign up with:", buy.email);

const deadline = Date.parse(buy.expires_at);
while (Date.now() < deadline) {
  await sleep(5000);
  const s = await nxb("email_status", { id: buy.id });
  if (s.status === "received") { console.log("Code:", s.code); break; }
  if (s.status !== "waiting") { console.log("No email (" + s.status + "), refunded"); break; }
}`,
    },
  },
};

const PRE = "nb-scroll overflow-x-auto bg-navy-950 p-5 font-mono text-[12.5px] leading-relaxed text-navy-100";
const curlFor = (a) => [`curl -X POST ${V2_BASE}`, `-d key=${V2_KEY}`, `-d action=${a.action}`, ...Object.entries(a.example || {}).map(([k, v]) => `-d ${k}=${v}`)].join(" \\\n  ");

function CodeBlock({ code, className = "" }) {
  const toast = useToast();
  return (
    <div className="relative">
      <button aria-label="Copy code" onClick={() => { navigator.clipboard?.writeText(code); toast.success("Copied"); }} className="absolute right-3 top-3 rounded-lg bg-white/10 p-1.5 text-navy-200 hover:bg-white/20"><Copy size={14} /></button>
      <pre className={`${PRE} ${className}`}>{code}</pre>
    </div>
  );
}

function ParamTable({ rows, action }) {
  const all = [["key", true, `Your API key (${V2_KEY})`], ["action", true, <code className="font-mono text-xs">{action}</code>], ...rows];
  return (
    <table className="w-full text-left text-sm">
      <thead><tr className="border-b border-[#f3ece3] text-xs uppercase text-navy-500"><th className="py-2">Parameter</th><th>Required</th><th>Description</th></tr></thead>
      <tbody className="divide-y divide-[#f6f1ea]">
        {all.map(([f, req, d]) => (
          <tr key={f}>
            <td className="py-2 font-mono text-xs text-brand-700">{f}</td>
            <td className="text-xs">{req ? <span className="font-semibold text-navy-800">Yes</span> : <span className="text-navy-500">Optional</span>}</td>
            <td className="text-navy-700">{d}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function V2Action({ a }) {
  const rows = a.params;
  return (
    <>
      <Card>
        <CardHeader title={a.title} subtitle={`POST /v2 · action=${a.action}`} action={<Badge tone="blue">POST</Badge>} />
        <CardBody className="space-y-4">
          <p className="text-sm text-navy-700">{a.desc}</p>
          <div className="overflow-x-auto">
            <ParamTable rows={rows} action={a.action} />
          </div>
          <p className="text-xs text-navy-500">Set <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono">action={a.action}</code>. Send parameters as form fields (application/x-www-form-urlencoded).</p>
          {a.typeTable && (
            <div>
              <p className="mb-2 text-sm font-semibold text-navy-900">Parameters by service type</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b border-[#f3ece3] text-xs uppercase text-navy-500"><th className="py-2">type</th><th>Required fields</th><th>Notes</th></tr></thead>
                  <tbody className="divide-y divide-[#f6f1ea]">
                    {SMM_TYPE_PARAMS.map(([t, f, n]) => (
                      <tr key={t}><td className="whitespace-nowrap py-2 pr-3 font-medium text-navy-900">{t}</td><td className="pr-3 font-mono text-xs text-brand-700">{f}</td><td className="text-xs text-navy-600">{n}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Example request" action={<Badge tone="navy">cURL</Badge>} />
        <CodeBlock code={curlFor(a)} className="rounded-b-2xl" />
      </Card>
      {a.responses.map((r, i) => (
        <Card key={i}>
          <CardHeader title={r.label ? `Example response · ${r.label}` : "Example response"}
            action={<Badge tone={r.body && !Array.isArray(r.body) && r.body.error ? "amber" : "green"}>{r.body && !Array.isArray(r.body) && r.body.error ? "Error" : "200 OK"}</Badge>} />
          <CodeBlock code={JSON.stringify(r.body, null, 2)} className="rounded-b-2xl" />
        </Card>
      ))}
    </>
  );
}

function V2Docs({ doc }) {
  const [section, setSection] = useState("overview");
  const [lang, setLang] = useState("cURL");
  const action = doc.actions.find((a) => a.id === section);
  const navItem = (id, label, mono) => (
    <button key={id} onClick={() => setSection(id)} className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${section === id ? "bg-brand-50 text-brand-700" : "text-navy-700 hover:bg-surface-muted"}`}>
      {label}{mono && <span className="ml-1.5 font-mono text-[11px] text-navy-500">{mono}</span>}
    </button>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-4">
      <Card className="h-fit lg:col-span-1">
        <nav className="p-3">
          {navItem("overview", "Overview")}
          <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Actions</p>
          {doc.actions.map((a) => navItem(a.id, a.title))}
          <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Guides</p>
          {navItem("examples", "Code examples")}
          {navItem("errors", "Errors")}
        </nav>
      </Card>
      <div className="space-y-5 lg:col-span-3">
        {section === "overview" && (<>
          <Card><CardHeader title={doc.label} subtitle="Reseller API v2" action={<Badge tone="blue">POST</Badge>} /><CardBody className="space-y-4 text-sm text-navy-700">
            <p>{doc.intro}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[["API URL", V2_BASE], ["HTTP method", "POST"], ["Body", "Form fields: key, action, …"], ["Response", "JSON · currency GHS"]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-muted p-3"><p className="text-xs text-navy-500">{k}</p><p className="mt-0.5 break-all font-mono text-xs font-medium text-navy-900">{v}</p></div>
              ))}
            </div>
            <p>Authenticate by sending your secret key in the <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono text-xs">key</code> parameter (keys start with <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono text-xs">nxb_live_</code>). Call the API from your server only. Manage keys on the <Link to="/app/api-keys" className="font-medium text-brand-700">API Keys</Link> page.</p>
            <p>Prices are charged in GHS from your <Link to="/app/wallet" className="font-medium text-brand-700">cash balance</Link>. Refunds go back to it automatically. Errors return <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono text-xs">{`{"error": "..."}`}</code>.</p>
          </CardBody></Card>
          <Card><CardHeader title="Statuses" />
            <div className="divide-y divide-[#f6f1ea]">
              {doc.statuses.map(([s, d]) => (
                <div key={s} className="flex items-center gap-4 px-5 py-3"><Badge status={s} className="w-28 justify-center">{s}</Badge><span className="flex-1 text-sm text-navy-600">{d}</span></div>
              ))}
            </div>
          </Card>
          <Card><CardHeader title="Actions" />
            <div className="divide-y divide-[#f6f1ea]">
              {doc.actions.map((a) => (
                <button key={a.id} onClick={() => setSection(a.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-surface-muted">
                  <span className="w-40 font-mono text-xs text-brand-700">{a.action}</span>
                  <span className="flex-1 text-sm font-medium text-navy-900">{a.title}</span>
                </button>
              ))}
            </div>
          </Card>
        </>)}

        {action && <V2Action a={action} />}

        {section === "examples" && (
          <Card>
            <CardHeader title={doc.examplesTitle} action={
              <div className="flex gap-1">{Object.keys(doc.examples).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={`rounded-md px-2.5 py-1 text-xs font-medium ${lang === l ? "bg-navy-800 text-white" : "text-navy-600 hover:bg-surface-sunken"}`}>{l}</button>
              ))}</div>} />
            <CodeBlock code={doc.examples[lang]} className="rounded-b-2xl" />
          </Card>
        )}

        {section === "errors" && (
          <Card><CardHeader title="Errors" subtitle={`Returned as {"error": "..."} with HTTP 200`} />
            <div className="divide-y divide-[#f6f1ea]">
              {doc.errors.map((e) => (
                <div key={e} className="px-5 py-3"><code className="font-mono text-xs text-navy-800">{JSON.stringify({ error: e })}</code></div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

export function ApiDocs() {
  const toast = useToast();
  const [product, setProduct] = useState("sms");
  const [lang, setLang] = useState("cURL");
  const [section, setSection] = useState("send");
  return (
    <>
      <PageHeader title="API Documentation" subtitle="Reference and examples for the Nexbridge Connect API." />
      {DEMO_NOTE}
      <Tabs className="mb-5" value={product} onChange={setProduct}
        tabs={[{ id: "sms", label: "SMS API" }, { id: "smm", label: "SMM orders" }, { id: "numbers", label: "SMS numbers" }, { id: "email", label: "Email codes" }]} />
      {product !== "sms" ? <V2Docs key={product} doc={V2[product]} /> : (
      <div className="grid gap-5 lg:grid-cols-4">
        <Card className="h-fit lg:col-span-1">
          <nav className="p-3">
            {[["auth", "Authentication"], ["send", "Send SMS"], ["bulk", "Send Bulk SMS"], ["status", "Delivery Status"], ["balance", "Check Balance"], ["errors", "Error Codes"]].map(([id, label]) => (
              <button key={id} onClick={() => setSection(id)} className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${section === id ? "bg-brand-50 text-brand-700" : "text-navy-700 hover:bg-surface-muted"}`}>{label}</button>
            ))}
          </nav>
        </Card>

        <div className="space-y-5 lg:col-span-3">
          {section === "auth" && (
            <Card><CardHeader title="Authentication" /><CardBody className="space-y-3 text-sm text-navy-700">
              <p>Authenticate every request with your secret API key in the <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono text-xs">Authorization</code> header as a Bearer token.</p>
              <div className="rounded-lg bg-navy-950 p-4 font-mono text-xs text-navy-100">Authorization: Bearer nxb_live_...</div>
              <p>Keep keys secret and server-side. Manage them from the <Link to="/app/api-keys" className="font-medium text-brand-700">API Keys</Link> page.</p>
            </CardBody></Card>
          )}

          {(section === "send" || section === "bulk") && (
            <>
              <Card>
                <CardHeader title={section === "send" ? "Send a single SMS" : "Send bulk SMS"}
                  subtitle={section === "send" ? "POST /v1/sms/send" : "POST /v1/sms/bulk"} action={<Badge tone="blue">POST</Badge>} />
                <CardBody>
                  <p className="mb-3 text-sm text-navy-700">
                    {section === "send"
                      ? "Send a message to a single recipient."
                      : "Send the same message to many recipients or contact groups in one request."}
                  </p>
                  <table className="w-full text-left text-sm">
                    <thead><tr className="border-b border-[#f3ece3] text-xs uppercase text-navy-500"><th className="py-2">Field</th><th>Type</th><th>Description</th></tr></thead>
                    <tbody className="divide-y divide-[#f6f1ea]">
                      {(section === "send"
                        ? [["to", "string", "Recipient in E.164 format"], ["from", "string", "Approved sender ID"], ["message", "string", "Message body"], ["unicode", "boolean", "Optional. Force Unicode encoding"]]
                        : [["to", "array", "Array of recipient numbers"], ["groups", "array", "Optional contact group IDs"], ["from", "string", "Approved sender ID"], ["message", "string", "Supports {variables}"]]
                      ).map(([f, t, d]) => (
                        <tr key={f}><td className="py-2 font-mono text-xs text-brand-700">{f}</td><td className="text-xs text-navy-600">{t}</td><td className="text-navy-700">{d}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Example request" action={
                  <div className="flex gap-1">{Object.keys(SNIPPETS).map((l) => (
                    <button key={l} onClick={() => setLang(l)} className={`rounded-md px-2.5 py-1 text-xs font-medium ${lang === l ? "bg-navy-800 text-white" : "text-navy-600 hover:bg-surface-sunken"}`}>{l}</button>
                  ))}</div>} />
                <div className="relative">
                  <button aria-label="Copy code" onClick={() => { navigator.clipboard?.writeText(SNIPPETS[lang]); toast.success("Copied"); }} className="absolute right-3 top-3 rounded-lg bg-white/10 p-1.5 text-navy-200 hover:bg-white/20"><Copy size={14} /></button>
                  <pre className="nb-scroll overflow-x-auto rounded-b-2xl bg-navy-950 p-5 font-mono text-[12.5px] leading-relaxed text-navy-100">{SNIPPETS[lang]}</pre>
                </div>
              </Card>
              <Card>
                <CardHeader title="Example response" action={<Badge tone="green">200 OK</Badge>} />
                <pre className="nb-scroll overflow-x-auto rounded-b-2xl bg-navy-950 p-5 font-mono text-[12.5px] leading-relaxed text-navy-100">{`{
  "status": "success",
  "message_id": "msg_a91f3c22",
  "to": "+233201234567",
  "segments": 1,
  "credits_used": 1,
  "status_url": "/v1/sms/status/msg_a91f3c22"
}`}</pre>
              </Card>
            </>
          )}

          {section === "status" && (
            <Card><CardHeader title="Check delivery status" subtitle="GET /v1/sms/status/{message_id}" action={<Badge tone="navy">GET</Badge>} />
              <pre className="nb-scroll overflow-x-auto rounded-b-2xl bg-navy-950 p-5 font-mono text-[12.5px] leading-relaxed text-navy-100">{`{
  "message_id": "msg_a91f3c22",
  "status": "delivered",
  "delivered_at": "2026-11-18T09:42:11Z"
}`}</pre>
            </Card>
          )}

          {section === "balance" && (
            <Card><CardHeader title="Check balance" subtitle="GET /v1/balance" action={<Badge tone="navy">GET</Badge>} />
              <pre className="nb-scroll overflow-x-auto rounded-b-2xl bg-navy-950 p-5 font-mono text-[12.5px] leading-relaxed text-navy-100">{`{
  "credits": 48250,
  "plan": "Business"
}`}</pre>
            </Card>
          )}

          {section === "errors" && (
            <Card><CardHeader title="Error codes" subtitle="Standard HTTP status codes" />
              <div className="divide-y divide-[#f6f1ea]">
                {ERRORS.map(([code, name, desc]) => (
                  <div key={code} className="flex items-center gap-4 px-5 py-3">
                    <Badge tone={+code < 300 ? "green" : +code < 500 ? "amber" : "red"} className="font-mono">{code}</Badge>
                    <span className="w-36 text-sm font-medium text-navy-900">{name}</span>
                    <span className="flex-1 text-sm text-navy-600">{desc}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>)}
    </>
  );
}

export function ApiLogs() {
  const columns = [
    { key: "method", header: "Method", render: (r) => <Badge tone={r.method === "GET" ? "navy" : "blue"}>{r.method}</Badge> },
    { key: "endpoint", header: "Endpoint", render: (r) => <span className="font-mono text-xs text-navy-800">{r.endpoint}</span> },
    { key: "status", header: "Status", render: (r) => <Badge tone={r.status < 300 ? "green" : r.status < 500 ? "amber" : "red"} className="font-mono">{r.status}</Badge> },
    { key: "ms", header: "Latency", align: "right", render: (r) => `${r.ms} ms` },
    { key: "ip", header: "IP", render: (r) => <span className="font-mono text-xs text-navy-600">{r.ip}</span> },
    { key: "time", header: "Time", render: (r) => relTime(r.time) },
  ];
  return (
    <>
      <PageHeader title="API Logs" subtitle="Inspect recent API requests to your account." />
      {DEMO_NOTE}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Requests (logged)" value={API_LOGS.length} icon={ScrollText} tone="brand" />
        <StatCard label="Success rate" value={`${Math.round((API_LOGS.filter((l) => l.status < 300).length / API_LOGS.length) * 100)}%`} icon={CheckCircle2} tone="green" />
        <StatCard label="Errors" value={API_LOGS.filter((l) => l.status >= 400).length} icon={XCircle} tone="red" />
      </div>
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
      <PageHeader title="Webhook Configuration" subtitle="Receive real-time event callbacks at your endpoints."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>Add webhook</Button>} />
      {DEMO_NOTE}
      <div className="space-y-3">
        {hooks.map((h) => (
          <Card key={h.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600"><Webhook size={19} /></span>
              <div>
                <div className="flex items-center gap-2"><Badge tone="navy" className="font-mono">{h.event}</Badge><Badge status={h.status === "active" ? "active" : "pending"}>{h.status}</Badge></div>
                <p className="mt-1 font-mono text-xs text-navy-600">{h.url}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-navy-500">{h.lastDelivery ? `Last: ${relTime(h.lastDelivery)}` : "No deliveries yet"}</span>
              <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => toast.info("Test event sent")}>Test</Button>
              <Button size="sm" variant="ghost" aria-label="Remove webhook" icon={Trash2} onClick={() => { setHooks((x) => x.filter((y) => y.id !== h.id)); toast.success("Webhook removed"); }} />
            </div>
          </Card>
        ))}
      </div>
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
