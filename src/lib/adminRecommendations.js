// Smart Admin Recommendations Engine
// Analyzes live Supabase telemetry + upstream provider balance to produce
// prioritized, actionable recommendations for liquidity, pricing, ops, growth, and security.
import { supabase, isSupabaseConfigured } from "./supabase";
import { smm } from "../services/provider";
import { fmtGhs, fmtInt } from "./format";

const DISMISSED_KEY = "nxb.admin.rec.dismissed.v1";
const CACHE_TTL_MS = 15_000;
let telemetryCache = { at: 0, data: null, inflight: null };

export function invalidateAdminTelemetry() {
  telemetryCache = { at: 0, data: null, inflight: null };
}

export function loadDismissedRecs() {
  try {
    const raw = JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveDismissedRecs(ids) {
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

export async function fetchAdminTelemetry({ force = false } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return {
      connected: false,
      profiles: [],
      wallets: [],
      settings: { global_markup: 25, category_overrides: {}, low_balance_threshold: 500, sms_rate_ghs: 0.04, auto_sync: true },
      smmOrders: [],
      smsOrders: [],
      emailOrders: [],
      smsMessages: [],
      apiKeys: [],
      upstreamBalance: null,
      upstreamError: "Supabase not configured",
      fetchedAt: new Date().toISOString(),
    };
  }

  const now = Date.now();
  if (!force && telemetryCache.data && now - telemetryCache.at < CACHE_TTL_MS) {
    return telemetryCache.data;
  }
  if (!force && telemetryCache.inflight) {
    return telemetryCache.inflight;
  }

  const run = (async () => {
    const [profRes, walRes, setRes, smmRes, smsRes, emailRes, msgRes, keyRes, balRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, org_name, email, role, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("wallets").select("user_id, cash_balance"),
      supabase.from("reseller_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("smm_orders").select("id, cost, sell, refunded_amount, status, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("sms_orders").select("id, cost, sell, refunded_amount, status, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("email_orders").select("id, cost, sell, refunded_amount, status, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("sms_messages").select("id, status, cost_ghs, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("api_keys").select("id, user_id, name, prefix, status, last_used_at, created_at").limit(500),
      smm.balance().catch((e) => ({ error: e?.message || "Unavailable" })),
    ]);

    const snapshot = {
      connected: true,
      profiles: profRes.data || [],
      wallets: walRes.data || [],
      settings: setRes.data || {
        global_markup: 25,
        category_overrides: {},
        low_balance_threshold: 500,
        sms_rate_ghs: 0.04,
        auto_sync: true,
      },
      smmOrders: smmRes.data || [],
      smsOrders: smsRes.data || [],
      emailOrders: emailRes.data || [],
      smsMessages: msgRes.data || [],
      apiKeys: keyRes.data || [],
      upstreamBalance: balRes && !balRes.error && balRes.balance != null ? Number(balRes.balance) : null,
      upstreamError: balRes?.error || null,
      fetchedAt: new Date().toISOString(),
    };
    telemetryCache = { at: Date.now(), data: snapshot, inflight: null };
    return snapshot;
  })();

  telemetryCache.inflight = run;
  try {
    return await run;
  } catch (err) {
    telemetryCache.inflight = null;
    throw err;
  }
}

const SEV_WEIGHT = { critical: 0, warning: 1, opportunity: 2, info: 3 };
const SEV_PENALTY = { critical: 24, warning: 12, opportunity: 5, info: 2 };

export function buildAdminRecommendations(t) {
  const items = [];
  const now = Date.now();
  const STUCK_MS = 15 * 60 * 1000;

  const profiles = t.profiles || [];
  const wallets = t.wallets || [];
  const settings = t.settings || {};
  const smmOrders = t.smmOrders || [];
  const smsOrders = t.smsOrders || [];
  const emailOrders = t.emailOrders || [];
  const smsMessages = t.smsMessages || [];
  const apiKeys = t.apiKeys || [];

  const walletMap = new Map(wallets.map((w) => [w.user_id, Number(w.cash_balance || 0)]));
  const walletFloat = wallets.reduce((a, w) => a + Number(w.cash_balance || 0), 0);
  const lowThreshold = Number(settings.low_balance_threshold ?? 500);
  const globalMarkup = Number(settings.global_markup ?? 25);
  const overrides = settings.category_overrides && typeof settings.category_overrides === "object"
    ? settings.category_overrides
    : {};
  const smsRate = Number(settings.sms_rate_ghs ?? 0.04);

  // ── 1. LIQUIDITY & FLOAT RISK ───────────────────────────────────────────────
  if (t.upstreamBalance === null) {
    items.push({
      id: "upstream-unreachable",
      category: "liquidity",
      severity: "critical",
      title: "Upstream provider balance unreachable",
      summary: t.upstreamError
        ? `The smmlockedin.com balance check returned: "${t.upstreamError}". Customer SMM, SMS number, and email code orders may fail until resolved.`
        : "Unable to verify upstream reseller balance. Test the provider connection and confirm SMMLOCKEDIN_API_KEY is set.",
      impact: "Orders blocked",
      metric: "Provider offline",
      action: { label: "Test connection", to: "/admin/provider" },
    });
  } else {
    if (walletFloat > 0 && t.upstreamBalance < walletFloat) {
      const shortfall = walletFloat - t.upstreamBalance;
      items.push({
        id: "liquidity-shortfall",
        category: "liquidity",
        severity: "critical",
        title: "Customer wallet float exceeds upstream balance",
        summary: `Customers currently hold ${fmtGhs(walletFloat)} in wallets, while your upstream provider holds ${fmtGhs(t.upstreamBalance)}. Top up at least ${fmtGhs(shortfall)} to guarantee uninterrupted fulfillment.`,
        impact: `Shortfall ${fmtGhs(shortfall)}`,
        metric: `${fmtGhs(t.upstreamBalance)} vs ${fmtGhs(walletFloat)} float`,
        action: { label: "Open provider", to: "/admin/provider" },
      });
    } else if (lowThreshold > 0 && t.upstreamBalance < lowThreshold) {
      items.push({
        id: "low-upstream-balance",
        category: "liquidity",
        severity: "warning",
        title: "Upstream balance below alert threshold",
        summary: `Provider balance (${fmtGhs(t.upstreamBalance)}) is below your configured alert level (${fmtGhs(lowThreshold)}). Top up before high-volume orders drain the account.`,
        impact: "Refill soon",
        metric: `${fmtGhs(t.upstreamBalance)} / ${fmtGhs(lowThreshold)}`,
        action: { label: "Manage threshold", to: "/admin/provider" },
      });
    }
  }

  // ── 2. PRICING & MARGIN OPTIMIZATION ────────────────────────────────────────
  const allOrders = [...smmOrders, ...smsOrders, ...emailOrders];
  const netCost = allOrders.reduce((a, o) => {
    const voided = ["refunded", "cancelled", "failed", "Canceled"].includes(o.status);
    return a + (voided ? 0 : Number(o.cost || 0));
  }, 0);

  if (globalMarkup < 15) {
    const estLift = netCost > 0 ? netCost * ((25 - globalMarkup) / 100) : null;
    items.push({
      id: "low-global-markup",
      category: "pricing",
      severity: "opportunity",
      title: `Global reseller markup is low (${globalMarkup}%)`,
      summary: `Raising global markup to 25% keeps prices competitive while protecting margins against FX and payment gateway fees${estLift ? ` (≈ +${fmtGhs(estLift)} on recent volume)` : ""}.`,
      impact: estLift ? `+${fmtGhs(estLift)} lift` : "Higher margin",
      metric: `Current: ${globalMarkup}%`,
      action: { label: "Apply 25% markup", quickAction: "apply_markup_25" },
      secondaryAction: { label: "Configure pricing", to: "/admin/provider" },
    });
  }

  const lowOverrides = Object.entries(overrides).filter(([, pct]) => pct !== null && pct !== "" && Number(pct) <= 5);
  if (lowOverrides.length > 0) {
    const names = lowOverrides.slice(0, 3).map(([k, v]) => `${k} (${v}%)`).join(", ");
    items.push({
      id: "low-category-overrides",
      category: "pricing",
      severity: "warning",
      title: `${lowOverrides.length} categor${lowOverrides.length === 1 ? "y has" : "ies have"} near-zero markup`,
      summary: `Overrides set at ≤5%: ${names}. At very low margins, mobile money fees can make orders unprofitable.`,
      impact: "Margin leakage",
      metric: `${lowOverrides.length} categories`,
      action: { label: "Review overrides", to: "/admin/services" },
    });
  }

  if (smsRate <= 0.02) {
    items.push({
      id: "low-sms-rate",
      category: "pricing",
      severity: "warning",
      title: `Per-SMS gateway rate looks very low (${fmtGhs(smsRate)})`,
      summary: "Confirm your TxtConnect wholesale cost per SMS segment so outbound SMS campaigns maintain positive margin.",
      impact: "Verify SMS margin",
      metric: `${fmtGhs(smsRate)} / SMS`,
      action: { label: "Edit SMS pricing", to: "/admin/pricing" },
    });
  }

  if (!settings.auto_sync) {
    items.push({
      id: "autosync-off",
      category: "pricing",
      severity: "info",
      title: "Provider catalog auto-sync is disabled",
      summary: "When auto-sync is off, upstream price increases won't be pulled automatically, which can silently compress reseller margins.",
      impact: "Prevent stale rates",
      metric: "Auto-sync: Off",
      action: { label: "Enable auto-sync", quickAction: "enable_autosync" },
    });
  }

  // ── 3. ORDER OPERATIONS & STUCK JOBS ────────────────────────────────────────
  const stuckWaiting = [
    ...smsOrders.filter((o) => o.status === "waiting" && now - new Date(o.created_at).getTime() > STUCK_MS),
    ...emailOrders.filter((o) => o.status === "waiting" && now - new Date(o.created_at).getTime() > STUCK_MS),
  ];

  if (stuckWaiting.length > 0) {
    items.push({
      id: "stuck-verifications",
      category: "operations",
      severity: "warning",
      title: `${fmtInt(stuckWaiting.length)} verification order${stuckWaiting.length === 1 ? "" : "s"} stuck in waiting`,
      summary: "These SMS numbers or email inboxes have been waiting over 15 minutes. Poll their status or trigger auto-refund reconciliation.",
      impact: "Customer wait time",
      metric: `${stuckWaiting.length} stuck >15m`,
      action: { label: "Inspect orders", to: "/admin/reseller-orders" },
    });
  }

  const refundedOrders = allOrders.filter((o) => ["refunded", "cancelled", "failed", "Canceled"].includes(o.status));
  if (allOrders.length >= 5) {
    const failPct = Math.round((refundedOrders.length / allOrders.length) * 100);
    if (failPct >= 25) {
      items.push({
        id: "high-refund-rate",
        category: "operations",
        severity: "warning",
        title: `Elevated order cancellation/refund rate (${failPct}%)`,
        summary: `${refundedOrders.length} of ${allOrders.length} recent orders were refunded, cancelled, or failed. Disable unreliable SMM services or low-success countries.`,
        impact: `${failPct}% non-completed`,
        metric: `${refundedOrders.length}/${allOrders.length} orders`,
        action: { label: "Audit orders", to: "/admin/reseller-orders" },
      });
    }
  }

  const failedSms = smsMessages.filter((m) => String(m.status).toLowerCase() === "failed");
  if (failedSms.length > 0) {
    items.push({
      id: "failed-sms-deliveries",
      category: "operations",
      severity: "warning",
      title: `${fmtInt(failedSms.length)} failed outbound SMS message${failedSms.length === 1 ? "" : "s"}`,
      summary: "Check TxtConnect API key, sender ID approval status, and recipient number formatting on the Campaigns monitor.",
      impact: "Delivery drop",
      metric: `${failedSms.length} failed`,
      action: { label: "View SMS logs", to: "/admin/campaigns" },
    });
  }

  // ── 4. CUSTOMER GROWTH & ACTIVATION ─────────────────────────────────────────
  const customers = profiles.filter((p) => p.role !== "admin");
  const unfundedCustomers = customers.filter((p) => (walletMap.get(p.id) || 0) <= 0);

  if (unfundedCustomers.length > 0) {
    items.push({
      id: "unfunded-customers",
      category: "growth",
      severity: "opportunity",
      title: `${fmtInt(unfundedCustomers.length)} customer account${unfundedCustomers.length === 1 ? " has" : "s have"} GH₵0.00 balance`,
      summary: "New signups with zero balance often stall before placing their first order. Consider crediting a small GH₵5 starter bonus to drive activation.",
      impact: "Boost first-order rate",
      metric: `${unfundedCustomers.length}/${customers.length} unfunded`,
      action: { label: "Credit wallets", to: "/admin/credits" },
    });
  }

  if (allOrders.length === 0 && smsMessages.length === 0) {
    items.push({
      id: "no-orders-yet",
      category: "growth",
      severity: "info",
      title: "Ready for your first live transaction",
      summary: "Switch to Customer View or credit a test wallet to place a live end-to-end SMM, SMS number, email code, or TxtConnect SMS order.",
      impact: "Verify live funnel",
      metric: "0 orders recorded",
      action: { label: "Credit test wallet", to: "/admin/credits" },
    });
  }

  // ── 5. SECURITY & READINESS ─────────────────────────────────────────────────
  const admins = profiles.filter((p) => p.role === "admin");
  if (admins.length <= 1) {
    items.push({
      id: "single-admin",
      category: "security",
      severity: "info",
      title: "Only 1 administrator account configured",
      summary: "Add a trusted backup admin account so operations continue smoothly if you lose access to your primary login.",
      impact: "Account recovery",
      metric: `${admins.length} admin`,
      action: { label: "Manage admins", to: "/admin/users" },
    });
  }

  const activeKeys = apiKeys.filter((k) => k.status !== "revoked");
  if (activeKeys.length === 0 && customers.length > 0) {
    items.push({
      id: "no-reseller-api-keys",
      category: "growth",
      severity: "opportunity",
      title: "No customer v2 API keys generated yet",
      summary: "Resellers using the v2 API drive recurring automated volume. Share your /app/api-docs endpoint with power customers.",
      impact: "Unlock API resellers",
      metric: "0 active keys",
      action: { label: "Monitor API keys", to: "/admin/api" },
    });
  }

  items.sort((a, b) => (SEV_WEIGHT[a.severity] ?? 9) - (SEV_WEIGHT[b.severity] ?? 9));

  const penalty = items.reduce((acc, item) => acc + (SEV_PENALTY[item.severity] ?? 0), 0);
  const score = Math.max(15, Math.min(100, 100 - penalty));

  const counts = {
    total: items.length,
    critical: items.filter((i) => i.severity === "critical").length,
    warning: items.filter((i) => i.severity === "warning").length,
    opportunity: items.filter((i) => i.severity === "opportunity").length,
    info: items.filter((i) => i.severity === "info").length,
  };

  return { score, counts, items };
}
