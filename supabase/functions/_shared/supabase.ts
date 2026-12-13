import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

export const DEFAULT_BASE_URL = "https://smmlockedin.com/api/v2";
export const CURRENCY = "GHS";

export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

export interface ResellerSettings {
  id: number;
  base_url: string;
  global_markup: number;
  category_overrides: Record<string, number>;
  disabled_services: Array<number | string>;
  auto_sync: boolean;
  sync_every_mins: number;
  low_balance_threshold: number;
  key_hint: string;
  // deno-lint-ignore no-explicit-any
  system_config?: Record<string, any>;
}

export interface AuthContext {
  userId: string;
  email: string;
  role: "customer" | "admin";
  orgName: string;
  suspended: boolean;
}

export interface DispatchContext {
  admin: SupabaseClient;
  userId: string;
  isAdmin: boolean;
  suspended?: boolean;
  mode: "proxy" | "v2";
  settings: ResellerSettings;
}

export const r2 = (n: number | string): number =>
  Math.round(Number(n) * 100) / 100;

export const r4 = (n: number | string): number =>
  Math.round(Number(n) * 10000) / 10000;

export function toIdList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((x) => String(x).trim()).filter(Boolean);
  }
  if (v == null) return [];
  return String(v)
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

export function nonEmptyLines(v: unknown): string[] {
  return String(v ?? "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getAdminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function getUserFromRequest(
  req: Request,
  admin?: SupabaseClient,
): Promise<AuthContext | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const token = match[1].trim();
  if (!token) return null;

  const client = admin ?? getAdminClient();
  const { data: userData, error: userError } = await client.auth.getUser(token);
  if (userError || !userData?.user) return null;

  const user = userData.user;
  const { data: profile } = await client
    .from("profiles")
    .select("id, email, role, org_name, suspended")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role === "admin" ? "admin" : "customer";
  return {
    userId: user.id,
    email: profile?.email ?? user.email ?? "",
    role,
    orgName: profile?.org_name ?? "",
    suspended: Boolean(profile?.suspended),
  };
}

export async function loadSettings(
  admin: SupabaseClient,
): Promise<ResellerSettings> {
  const defaults: ResellerSettings = {
    id: 1,
    base_url: DEFAULT_BASE_URL,
    global_markup: 25,
    category_overrides: {},
    disabled_services: [],
    auto_sync: true,
    sync_every_mins: 60,
    low_balance_threshold: 500,
    key_hint: "",
  };

  const { data, error } = await admin
    .from("reseller_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return defaults;

  return {
    id: 1,
    base_url:
      typeof data.base_url === "string" && data.base_url.trim()
        ? data.base_url.trim()
        : DEFAULT_BASE_URL,
    global_markup: Number(data.global_markup ?? 25),
    category_overrides:
      data.category_overrides && typeof data.category_overrides === "object"
        ? data.category_overrides
        : {},
    disabled_services: Array.isArray(data.disabled_services)
      ? data.disabled_services
      : [],
    auto_sync: Boolean(data.auto_sync ?? true),
    sync_every_mins: Number(data.sync_every_mins ?? 60),
    low_balance_threshold: Number(data.low_balance_threshold ?? 500),
    key_hint: String(data.key_hint ?? ""),
    system_config:
      data.system_config && typeof data.system_config === "object"
        ? data.system_config
        : {},
  };
}

export function getMarkupPct(
  category: string | null | undefined,
  settings: ResellerSettings,
): number {
  if (category != null && settings.category_overrides) {
    const override = settings.category_overrides[category];
    if (override != null && String(override) !== "") {
      return Number(override);
    }
  }
  return Number(settings.global_markup ?? 25);
}

export function applyMarkup(rate: number | string, pct: number): number {
  return r4(Number(rate) * (1 + (Number(pct) || 0) / 100));
}

export function computeSell(
  cost: number | string,
  category: string | null | undefined,
  settings: ResellerSettings,
): { cost: number; sell: number; markupPct: number } {
  const markupPct = getMarkupPct(category, settings);
  const numericCost = Number(cost) || 0;
  const sell = r2(applyMarkup(numericCost, markupPct));
  return { cost: r4(numericCost), sell, markupPct };
}

export function isServiceDisabled(
  serviceId: number | string,
  settings: ResellerSettings,
): boolean {
  const target = String(serviceId);
  return (settings.disabled_services || []).some((id) => String(id) === target);
}

/**
 * Calls the upstream smmlockedin.com API v2 using application/x-www-form-urlencoded.
 * Reads SMMLOCKEDIN_API_KEY from Deno.env and NEVER leaks it in errors or logs.
 */
// deno-lint-ignore no-explicit-any
export async function callUpstream(
  action: string,
  params: Record<string, unknown> = {},
  baseUrl: string = DEFAULT_BASE_URL,
): Promise<any> {
  const apiKey = Deno.env.get("SMMLOCKEDIN_API_KEY")?.trim();
  if (!apiKey) {
    return { error: "Upstream provider API key is not configured" };
  }

  const form = new URLSearchParams();
  form.set("key", apiKey);
  form.set("action", action);

  for (const [k, v] of Object.entries(params)) {
    if (k === "key" || k === "action") continue;
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) {
      const joined = v.map((x) => String(x).trim()).filter(Boolean).join(",");
      if (joined) form.set(k, joined);
    } else {
      form.set(k, String(v));
    }
  }

  try {
    const res = await fetch(baseUrl || DEFAULT_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: form.toString(),
    });

    const text = await res.text();
    try {
      const parsed = JSON.parse(text);
      return parsed;
    } catch {
      return {
        error: `Upstream provider returned invalid response (HTTP ${res.status})`,
      };
    }
  } catch {
    return { error: "Could not reach upstream provider" };
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function debitWallet(
  admin: SupabaseClient,
  userId: string,
  amount: number,
  memo: string,
  refType: string,
  refId: string | null = null,
): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  const rounded = r2(amount);
  const charge = rounded > 0 ? rounded : 0.01;
  const { data, error } = await admin.rpc("wallet_debit", {
    p_user_id: userId,
    p_amount: charge,
    p_memo: memo,
    p_ref_type: refType,
    p_ref_id: refId,
  });

  if (error) {
    const msg = error.message || "";
    if (msg.includes("INSUFFICIENT_BALANCE")) {
      return { ok: false, error: "Not enough funds on balance" };
    }
    if (msg.includes("WALLET_NOT_FOUND")) {
      return { ok: false, error: "Wallet not found for account" };
    }
    return { ok: false, error: "Could not debit wallet" };
  }
  return { ok: true, balance: Number(data ?? 0) };
}

async function creditWallet(
  admin: SupabaseClient,
  userId: string,
  amount: number,
  memo: string,
  refType: string,
  refId: string | null = null,
): Promise<void> {
  const rounded = r2(amount);
  if (rounded <= 0) return;
  await admin.rpc("wallet_credit", {
    p_user_id: userId,
    p_amount: rounded,
    p_memo: memo,
    p_ref_type: refType,
    p_ref_id: refId,
  });
}

// ── Shared Reseller Action Dispatcher ────────────────────────────────────────

// deno-lint-ignore no-explicit-any
async function syncSmmOrderStatus(
  ctx: DispatchContext,
  // deno-lint-ignore no-explicit-any
  row: any,
  // deno-lint-ignore no-explicit-any
  entry: any,
): Promise<void> {
  if (!row || !entry || entry.error) return;

  const status = String(entry.status ?? row.status);
  const startCount = Number(entry.start_count ?? row.start_count ?? 0) || 0;
  const remains = Math.max(0, Number(entry.remains ?? row.remains ?? 0) || 0);
  const total = Math.max(1, Number(row.quantity || 1) * Number(row.runs || 1));

  let refundAmt = Number(row.refunded_amount ?? 0);

  if (status === "Partial" && remains > 0) {
    const calc = r2((Number(row.sell) * Math.min(remains, total)) / total);
    if (calc > 0) {
      await creditWallet(
        ctx.admin,
        row.user_id,
        calc,
        `Partial refund · order #${row.upstream_order_id}`,
        "refund_smm",
        String(row.upstream_order_id),
      );
      refundAmt = Math.max(refundAmt, calc);
    }
  } else if (status === "Canceled") {
    const effectiveRemains = remains > 0 ? Math.min(remains, total) : total;
    const calc = r2((Number(row.sell) * effectiveRemains) / total);
    if (calc > 0) {
      await creditWallet(
        ctx.admin,
        row.user_id,
        calc,
        `Canceled order refund · #${row.upstream_order_id}`,
        "refund_smm",
        String(row.upstream_order_id),
      );
      refundAmt = Math.max(refundAmt, calc);
    }
  }

  await ctx.admin
    .from("smm_orders")
    .update({
      status,
      start_count: startCount,
      remains,
      refunded_amount: refundAmt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
}

// deno-lint-ignore no-explicit-any
async function syncSmsOrderStatus(
  ctx: DispatchContext,
  // deno-lint-ignore no-explicit-any
  row: any,
  // deno-lint-ignore no-explicit-any
  entry: any,
): Promise<void> {
  if (!row || !entry || entry.error) return;

  const status = String(entry.status ?? row.status);
  const code = entry.code ?? row.code ?? null;
  const sms = entry.text ?? entry.sms ?? row.sms ?? null;
  const retryId = entry.retry_id != null && String(entry.retry_id) !== ""
    ? String(entry.retry_id)
    : null;
  const expiresAt = entry.expires_at ?? row.expires_at ?? null;

  let refundAmt = Number(row.refunded_amount ?? 0);

  if (retryId) {
    // Auto-retry: charge carries over to child order. Do NOT refund parent or debit again.
    const { data: existingChild } = await ctx.admin
      .from("sms_orders")
      .select("id")
      .eq("user_id", row.user_id)
      .eq("upstream_id", retryId)
      .maybeSingle();

    if (!existingChild) {
      const childUp = await callUpstream(
        "sms_status",
        { id: retryId },
        ctx.settings.base_url,
      );
      await ctx.admin.from("sms_orders").insert({
        user_id: row.user_id,
        upstream_id: retryId,
        service: row.service,
        service_name: row.service_name,
        country: row.country,
        country_name: row.country_name,
        number: String(childUp?.number ?? ""),
        cost: row.cost,
        sell: row.sell,
        markup_pct: row.markup_pct,
        auto_retry: row.auto_retry,
        status: String(childUp?.status ?? "waiting"),
        code: childUp?.code ?? null,
        sms: childUp?.text ?? childUp?.sms ?? null,
        retry_id: childUp?.retry_id ? String(childUp.retry_id) : null,
        parent_id: row.upstream_id,
        attempt: Number(row.attempt || 1) + 1,
        refunded_amount: 0,
        expires_at: childUp?.expires_at ?? expiresAt,
      });
    }
  } else if (
    status === "refunded" ||
    status === "failed" ||
    status === "cancelled"
  ) {
    const sellAmt = r2(Number(row.sell));
    if (sellAmt > 0) {
      await creditWallet(
        ctx.admin,
        row.user_id,
        sellAmt,
        `SMS number ${status} · #${row.upstream_id}`,
        "refund_sms",
        String(row.upstream_id),
      );
      refundAmt = Math.max(refundAmt, sellAmt);
    }
  }

  await ctx.admin
    .from("sms_orders")
    .update({
      status,
      code,
      sms,
      retry_id: retryId,
      expires_at: expiresAt,
      refunded_amount: refundAmt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
}

// deno-lint-ignore no-explicit-any
async function syncEmailOrderStatus(
  ctx: DispatchContext,
  // deno-lint-ignore no-explicit-any
  row: any,
  // deno-lint-ignore no-explicit-any
  entry: any,
): Promise<void> {
  if (!row || !entry || entry.error) return;

  const status = String(entry.status ?? row.status);
  const code = entry.code ?? row.code ?? null;
  const message = entry.text ?? entry.message ?? row.message ?? null;
  const expiresAt = entry.expires_at ?? row.expires_at ?? null;

  let refundAmt = Number(row.refunded_amount ?? 0);

  if (status === "refunded" || status === "failed" || status === "cancelled") {
    const sellAmt = r2(Number(row.sell));
    if (sellAmt > 0) {
      await creditWallet(
        ctx.admin,
        row.user_id,
        sellAmt,
        `Email inbox ${status} · #${row.upstream_id}`,
        "refund_email",
        String(row.upstream_id),
      );
      refundAmt = Math.max(refundAmt, sellAmt);
    }
  }

  await ctx.admin
    .from("email_orders")
    .update({
      status,
      code,
      message,
      expires_at: expiresAt,
      refunded_amount: refundAmt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
}

/**
 * Executes a reseller action on behalf of `ctx.userId`.
 * Returns `{ status, body }` so both `reseller-proxy` and `reseller-v2` can wrap with `jsonResponse`.
 */
export async function dispatchResellerAction(
  ctx: DispatchContext,
  action: string,
  params: Record<string, unknown>,
): Promise<{ status: number; body: unknown }> {
  const { admin, userId, isAdmin, mode, settings } = ctx;
  const baseUrl = settings.base_url;
  const sys = settings.system_config || {};
  const modules = sys.modules || {};

  // Server-side governance enforcement for non-admin traffic
  if (!isAdmin) {
    let isSuspended = Boolean(ctx.suspended);
    if (mode === "v2" && !isSuspended) {
      const { data: prof } = await admin
        .from("profiles")
        .select("suspended")
        .eq("id", userId)
        .maybeSingle();
      isSuspended = Boolean(prof?.suspended);
    }
    if (isSuspended) {
      return {
        status: 403,
        body: { error: "Account is suspended. Contact NexBridge support." },
      };
    }
    if (sys.maintenance?.enabled === true) {
      return {
        status: 503,
        body: {
          error:
            sys.maintenance?.message ||
            "Platform is undergoing scheduled maintenance. Please try again shortly.",
        },
      };
    }
    if (mode === "v2" && modules.api_v2 === false) {
      return {
        status: 503,
        body: { error: "Reseller API v2 is temporarily disabled by the administrator." },
      };
    }
    if (action === "add" && modules.smm_growth === false && modules.digital_store === false) {
      return { status: 200, body: { error: "Orders are temporarily paused by the administrator." } };
    }
    if (action === "refill" && modules.refills === false) {
      return { status: 200, body: { error: "Refill requests are temporarily paused by the administrator." } };
    }
    if (action === "sms_buy" && modules.sms_numbers === false) {
      return { status: 200, body: { error: "SMS verification numbers are temporarily paused by the administrator." } };
    }
    if (action === "email_buy" && modules.email_codes === false) {
      return { status: 200, body: { error: "Email verification codes are temporarily paused by the administrator." } };
    }
  }

  switch (action) {
    // ── Admin-only connection test (proxy only) ────────────────────────────
    case "admin_test_connection": {
      if (mode !== "proxy" || !isAdmin) {
        return { status: 403, body: { error: "Admin access required" } };
      }
      const hasKey = Boolean(Deno.env.get("SMMLOCKEDIN_API_KEY")?.trim());
      const t0 = performance.now();
      const res = await callUpstream("balance", {}, baseUrl);
      const ms = Math.round(performance.now() - t0);
      if (!res || res.error) {
        return {
          status: 200,
          body: {
            ok: false,
            ms,
            balance: null,
            currency: CURRENCY,
            hasKey,
            error: res?.error ?? "Connection failed",
          },
        };
      }
      return {
        status: 200,
        body: {
          ok: true,
          ms,
          balance: String(res.balance ?? "0.00000"),
          currency: String(res.currency ?? CURRENCY),
          hasKey,
        },
      };
    }

    // ── Balance ────────────────────────────────────────────────────────────
    case "balance": {
      if (mode === "v2") {
        const { data: wallet } = await admin
          .from("wallets")
          .select("cash_balance")
          .eq("user_id", userId)
          .maybeSingle();
        return {
          status: 200,
          body: {
            balance: Number(wallet?.cash_balance ?? 0).toFixed(2),
            currency: CURRENCY,
          },
        };
      }
      if (!isAdmin) {
        return { status: 403, body: { error: "Admin access required" } };
      }
      const res = await callUpstream("balance", {}, baseUrl);
      return { status: 200, body: res };
    }

    // ── SMM: services ──────────────────────────────────────────────────────
    case "services": {
      const res = await callUpstream("services", {}, baseUrl);
      if (!Array.isArray(res)) return { status: 200, body: res };
      if (mode === "v2") {
        // deno-lint-ignore no-explicit-any
        const markedUp = res
          .filter((s: any) => !isServiceDisabled(s.service, settings))
          // deno-lint-ignore no-explicit-any
          .map((s: any) => {
            const pct = getMarkupPct(s.category, settings);
            return {
              ...s,
              rate: applyMarkup(s.rate, pct).toFixed(2),
            };
          });
        return { status: 200, body: markedUp };
      }
      return { status: 200, body: res };
    }

    // ── SMM: add ───────────────────────────────────────────────────────────
    case "add": {
      const serviceId = params.service;
      if (serviceId == null || String(serviceId).trim() === "") {
        return { status: 200, body: { error: "Incorrect service ID" } };
      }
      if (isServiceDisabled(String(serviceId), settings)) {
        return { status: 200, body: { error: "Service is disabled" } };
      }

      const services = await callUpstream("services", {}, baseUrl);
      if (!Array.isArray(services)) {
        return {
          status: 200,
          body: { error: services?.error || "Could not load services catalog" },
        };
      }

      // deno-lint-ignore no-explicit-any
      const svc = services.find((s: any) => String(s.service) === String(serviceId));
      if (!svc) {
        return { status: 200, body: { error: "Incorrect service ID" } };
      }

      const serviceType = String(svc.type || "Default");
      let quantity = Math.floor(Number(params.quantity) || 0);
      if (
        serviceType === "Custom Comments" ||
        serviceType === "Custom Comments Package"
      ) {
        quantity = nonEmptyLines(params.comments).length;
        if (!quantity) {
          return { status: 200, body: { error: "Comments are required" } };
        }
      } else if (serviceType === "Mentions Custom List") {
        quantity = nonEmptyLines(params.usernames).length;
        if (!quantity) {
          return { status: 200, body: { error: "Usernames are required" } };
        }
      } else if (
        serviceType === "Package" ||
        serviceType.startsWith("Package")
      ) {
        quantity = 1;
      } else if (serviceType === "Subscriptions") {
        quantity = Math.max(1, Math.floor(Number(params.posts) || 1));
      }

      if (serviceType !== "Package" && serviceType !== "Subscriptions") {
        const min = Number(svc.min ?? 1);
        const max = Number(svc.max ?? 100000000);
        if (quantity < min) {
          return {
            status: 200,
            body: { error: `Quantity less than minimal ${svc.min}` },
          };
        }
        if (quantity > max) {
          return {
            status: 200,
            body: { error: `Quantity more than maximal ${svc.max}` },
          };
        }
      }

      const runs = params.runs ? Math.floor(Number(params.runs)) : 1;
      if (params.runs) {
        if (!svc.dripfeed) {
          return {
            status: 200,
            body: { error: "Drip-feed is not available for this service" },
          };
        }
        if (runs < 2 || !Number(params.interval)) {
          return {
            status: 200,
            body: { error: "Incorrect runs or interval" },
          };
        }
      }

      const rawCost =
        serviceType === "Package" || serviceType === "Custom Comments Package"
          ? Number(svc.rate) * runs
          : (Number(svc.rate) * quantity * runs) / 1000;

      const { cost, sell: computedSell, markupPct } = computeSell(
        rawCost,
        svc.category,
        settings,
      );
      const sell = computedSell > 0 ? computedSell : 0.01;

      const debit = await debitWallet(
        admin,
        userId,
        sell,
        `SMM order · ${svc.name || `Service #${svc.service}`}`,
        "smm_add",
        null,
      );
      if (!debit.ok) {
        return { status: 200, body: { error: debit.error } };
      }

      const forwardParams: Record<string, unknown> = {
        service: svc.service,
        link: params.link,
        quantity:
          serviceType === "Package" ||
          serviceType === "Custom Comments" ||
          serviceType === "Custom Comments Package" ||
          serviceType === "Mentions Custom List"
            ? undefined
            : quantity,
        runs: params.runs,
        interval: params.interval,
        comments: params.comments,
        usernames: params.usernames,
        username: params.username,
        hashtags: params.hashtags,
        hashtag: params.hashtag,
        media: params.media,
        answer_number: params.answer_number,
        groups: params.groups,
        min: params.min,
        max: params.max,
        posts: params.posts,
        delay: params.delay,
        expiry: params.expiry,
      };

      const up = await callUpstream("add", forwardParams, baseUrl);
      if (!up || up.error || up.order == null) {
        await creditWallet(
          admin,
          userId,
          sell,
          `Reversal · SMM order failed (${svc.name || svc.service})`,
          "reversal_smm",
          null,
        );
        return {
          status: 200,
          body: { error: up?.error || "Upstream order creation failed" },
        };
      }

      await admin.from("smm_orders").insert({
        user_id: userId,
        upstream_order_id: String(up.order),
        service_id: Number(svc.service),
        service_name: String(svc.name || ""),
        category: String(svc.category || ""),
        service_type: serviceType,
        link: String(params.link || params.username || ""),
        quantity,
        runs,
        cost,
        sell,
        markup_pct: markupPct,
        status: "Pending",
        start_count: 0,
        remains: quantity * runs,
        refunded_amount: 0,
      });

      return { status: 200, body: { order: up.order } };
    }

    // ── SMM: status / statusMany ───────────────────────────────────────────
    case "status":
    case "statusMany": {
      const isMulti = action === "statusMany" || params.orders != null;
      if (isMulti) {
        const ids = toIdList(params.orders);
        if (ids.length === 0) {
          return { status: 200, body: { error: "Incorrect order ID" } };
        }
        if (ids.length > 100) {
          return {
            status: 200,
            body: { error: "Maximum 100 orders per request" },
          };
        }

        let query = admin
          .from("smm_orders")
          .select("*")
          .in("upstream_order_id", ids);
        if (!isAdmin) query = query.eq("user_id", userId);
        const { data: rows } = await query;

        // deno-lint-ignore no-explicit-any
        const rowByUpstream = new Map<string, any>();
        for (const r of rows || []) {
          rowByUpstream.set(String(r.upstream_order_id), r);
        }

        const ownedIds = isAdmin
          ? ids
          : ids.filter((id) => rowByUpstream.has(id));

        // deno-lint-ignore no-explicit-any
        const result: Record<string, any> = {};
        if (ownedIds.length > 0) {
          const up = await callUpstream(
            "status",
            { orders: ownedIds.join(",") },
            baseUrl,
          );
          if (up && !up.error && typeof up === "object") {
            for (const id of ownedIds) {
              const entry = up[id];
              const row = rowByUpstream.get(id);
              if (entry && !entry.error && row) {
                await syncSmmOrderStatus(ctx, row, entry);
                result[id] =
                  mode === "v2"
                    ? { ...entry, charge: Number(row.sell).toFixed(5) }
                    : entry;
              } else {
                result[id] = entry ?? { error: "Incorrect order ID" };
              }
            }
          } else {
            return {
              status: 200,
              body: up?.error ? up : { error: "Failed to fetch order status" },
            };
          }
        }

        for (const id of ids) {
          if (!(id in result)) {
            result[id] = { error: "Incorrect order ID" };
          }
        }
        return { status: 200, body: result };
      }

      const orderId = String(params.order ?? "").trim();
      if (!orderId) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }

      let query = admin
        .from("smm_orders")
        .select("*")
        .eq("upstream_order_id", orderId);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();

      if (!isAdmin && !row) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }

      const up = await callUpstream("status", { order: orderId }, baseUrl);
      if (up && !up.error && row) {
        await syncSmmOrderStatus(ctx, row, up);
        if (mode === "v2") {
          return {
            status: 200,
            body: { ...up, charge: Number(row.sell).toFixed(5) },
          };
        }
      }
      return { status: 200, body: up };
    }

    // ── SMM: refill ────────────────────────────────────────────────────────
    case "refill": {
      if (params.orders != null) {
        const ids = toIdList(params.orders);
        if (ids.length === 0) {
          return { status: 200, body: { error: "Incorrect order ID" } };
        }
        let query = admin
          .from("smm_orders")
          .select("user_id, upstream_order_id")
          .in("upstream_order_id", ids);
        if (!isAdmin) query = query.eq("user_id", userId);
        const { data: rows } = await query;
        const ownerByOrder = new Map<string, string>();
        for (const r of rows || []) {
          ownerByOrder.set(String(r.upstream_order_id), r.user_id);
        }

        const ownedIds = isAdmin
          ? ids
          : ids.filter((id) => ownerByOrder.has(id));

        // deno-lint-ignore no-explicit-any
        const upMap = new Map<string, any>();
        if (ownedIds.length > 0) {
          const up = await callUpstream(
            "refill",
            { orders: ownedIds.join(",") },
            baseUrl,
          );
          if (Array.isArray(up)) {
            for (const item of up) {
              const oid = String(item.order);
              upMap.set(oid, item);
              if (item.refill && typeof item.refill !== "object") {
                await admin.from("smm_refills").insert({
                  user_id: ownerByOrder.get(oid) ?? userId,
                  upstream_refill_id: String(item.refill),
                  upstream_order_id: oid,
                  status: "Pending",
                });
              }
            }
          } else if (up?.error) {
            return { status: 200, body: up };
          }
        }

        const res = ids.map((id) =>
          upMap.has(id)
            ? upMap.get(id)
            : { order: Number(id) || id, refill: { error: "Incorrect order ID" } }
        );
        return { status: 200, body: res };
      }

      const orderId = String(params.order ?? "").trim();
      if (!orderId) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      let query = admin
        .from("smm_orders")
        .select("user_id, upstream_order_id")
        .eq("upstream_order_id", orderId);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();
      if (!isAdmin && !row) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }

      const up = await callUpstream("refill", { order: orderId }, baseUrl);
      if (up && !up.error && up.refill != null && typeof up.refill !== "object") {
        await admin.from("smm_refills").insert({
          user_id: row?.user_id ?? userId,
          upstream_refill_id: String(up.refill),
          upstream_order_id: orderId,
          status: "Pending",
        });
      }
      return { status: 200, body: up };
    }

    // ── SMM: refill_status / refillStatus ──────────────────────────────────
    case "refill_status":
    case "refillStatus": {
      if (params.refills != null) {
        const ids = toIdList(params.refills);
        if (ids.length === 0) {
          return { status: 200, body: { error: "Refill not found" } };
        }
        let query = admin
          .from("smm_refills")
          .select("id, upstream_refill_id")
          .in("upstream_refill_id", ids);
        if (!isAdmin) query = query.eq("user_id", userId);
        const { data: rows } = await query;
        const rowMap = new Map<string, string>();
        for (const r of rows || []) {
          rowMap.set(String(r.upstream_refill_id), r.id);
        }

        const ownedIds = isAdmin ? ids : ids.filter((id) => rowMap.has(id));
        // deno-lint-ignore no-explicit-any
        const upMap = new Map<string, any>();

        if (ownedIds.length > 0) {
          const up = await callUpstream(
            "refill_status",
            { refills: ownedIds.join(",") },
            baseUrl,
          );
          if (Array.isArray(up)) {
            for (const item of up) {
              const rid = String(item.refill);
              upMap.set(rid, item);
              const dbId = rowMap.get(rid);
              if (dbId && typeof item.status === "string") {
                await admin
                  .from("smm_refills")
                  .update({
                    status: item.status,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", dbId);
              }
            }
          } else if (up?.error) {
            return { status: 200, body: up };
          }
        }

        const res = ids.map((id) =>
          upMap.has(id)
            ? upMap.get(id)
            : { refill: Number(id) || id, status: { error: "Refill not found" } }
        );
        return { status: 200, body: res };
      }

      const refillId = String(params.refill ?? "").trim();
      if (!refillId) {
        return { status: 200, body: { error: "Refill not found" } };
      }
      let query = admin
        .from("smm_refills")
        .select("id, upstream_refill_id")
        .eq("upstream_refill_id", refillId);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();
      if (!isAdmin && !row) {
        return { status: 200, body: { error: "Refill not found" } };
      }

      const up = await callUpstream(
        "refill_status",
        { refill: refillId },
        baseUrl,
      );
      if (up && !up.error && typeof up.status === "string" && row) {
        await admin
          .from("smm_refills")
          .update({
            status: up.status,
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);
      }
      return { status: 200, body: up };
    }

    // ── SMM: cancel ────────────────────────────────────────────────────────
    case "cancel": {
      const ids = toIdList(params.orders ?? params.order);
      if (ids.length === 0) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      if (ids.length > 100) {
        return {
          status: 200,
          body: { error: "Maximum 100 orders per request" },
        };
      }

      let query = admin
        .from("smm_orders")
        .select("*")
        .in("upstream_order_id", ids);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: rows } = await query;

      // deno-lint-ignore no-explicit-any
      const rowByUpstream = new Map<string, any>();
      for (const r of rows || []) {
        rowByUpstream.set(String(r.upstream_order_id), r);
      }

      const ownedIds = isAdmin
        ? ids
        : ids.filter((id) => rowByUpstream.has(id));

      // deno-lint-ignore no-explicit-any
      const upMap = new Map<string, any>();
      if (ownedIds.length > 0) {
        const up = await callUpstream(
          "cancel",
          { orders: ownedIds.join(",") },
          baseUrl,
        );
        if (Array.isArray(up)) {
          for (const item of up) {
            const oid = String(item.order);
            upMap.set(oid, item);
            const row = rowByUpstream.get(oid);
            if (
              row &&
              item.cancel &&
              typeof item.cancel !== "object"
            ) {
              const total = Math.max(
                1,
                Number(row.quantity || 1) * Number(row.runs || 1),
              );
              const remains =
                row.status === "Pending"
                  ? total
                  : Number(row.remains) > 0
                  ? Math.min(Number(row.remains), total)
                  : total;
              const refundAmt = r2((Number(row.sell) * remains) / total);
              if (refundAmt > 0) {
                await creditWallet(
                  admin,
                  row.user_id,
                  refundAmt,
                  `Canceled order refund · #${row.upstream_order_id}`,
                  "refund_smm",
                  String(row.upstream_order_id),
                );
              }
              await admin
                .from("smm_orders")
                .update({
                  status: "Canceled",
                  remains,
                  refunded_amount: Math.max(
                    Number(row.refunded_amount ?? 0),
                    refundAmt,
                  ),
                  updated_at: new Date().toISOString(),
                })
                .eq("id", row.id);
            }
          }
        } else if (up?.error) {
          return { status: 200, body: up };
        }
      }

      const res = ids.map((id) =>
        upMap.has(id)
          ? upMap.get(id)
          : { order: Number(id) || id, cancel: { error: "Incorrect order ID" } }
      );
      return { status: 200, body: res };
    }

    // ── SMS: sms_services ──────────────────────────────────────────────────
    case "sms_services": {
      const search = String(params.search ?? "").trim();
      const res = await callUpstream("sms_services", search ? { search } : {}, baseUrl);
      if (mode === "v2" && Array.isArray(res)) {
        const pct = getMarkupPct("sms", settings);
        // deno-lint-ignore no-explicit-any
        return {
          status: 200,
          body: res.map((s: any) => ({
            ...s,
            ...(s.price_from != null ? { price_from: applyMarkup(s.price_from, pct).toFixed(2) } : {}),
          })),
        };
      }
      return { status: 200, body: res };
    }

    // ── SMS: sms_countries ─────────────────────────────────────────────────
    case "sms_countries": {
      const service = String(params.service ?? "").trim();
      if (!service) {
        return { status: 200, body: { error: "Incorrect service" } };
      }
      const res = await callUpstream("sms_countries", { service }, baseUrl);
      if (mode === "v2" && Array.isArray(res)) {
        const pct = getMarkupPct("sms", settings);
        // deno-lint-ignore no-explicit-any
        return {
          status: 200,
          body: res.map((c: any) => ({
            ...c,
            price: applyMarkup(c.price, pct).toFixed(2),
          })),
        };
      }
      return { status: 200, body: res };
    }

    // ── SMS: sms_buy ───────────────────────────────────────────────────────
    case "sms_buy": {
      const service = String(params.service ?? "").trim();
      const country = String(params.country ?? "").trim();
      const autoRetry = Number(params.auto_retry) === 1;
      if (!service) {
        return { status: 200, body: { error: "Incorrect service" } };
      }
      if (!country) {
        return { status: 200, body: { error: "Incorrect country" } };
      }

      const countries = await callUpstream(
        "sms_countries",
        { service },
        baseUrl,
      );
      if (!Array.isArray(countries)) {
        return {
          status: 200,
          body: { error: countries?.error || "Incorrect service" },
        };
      }

      // deno-lint-ignore no-explicit-any
      const offer = countries.find((c: any) => String(c.country) === country);
      if (!offer) {
        return { status: 200, body: { error: "Incorrect country" } };
      }
      if (Number(offer.count ?? 0) <= 0) {
        return { status: 200, body: { error: "No numbers available" } };
      }

      const { cost, sell: computedSell, markupPct } = computeSell(
        offer.price,
        "sms",
        settings,
      );
      const sell = computedSell > 0 ? computedSell : 0.01;

      const debit = await debitWallet(
        admin,
        userId,
        sell,
        `SMS number · ${service.toUpperCase()} (${offer.name || country})`,
        "sms_buy",
        null,
      );
      if (!debit.ok) {
        return { status: 200, body: { error: debit.error } };
      }

      const up = await callUpstream(
        "sms_buy",
        { service, country, auto_retry: autoRetry ? 1 : 0 },
        baseUrl,
      );
      if (!up || up.error || up.id == null) {
        await creditWallet(
          admin,
          userId,
          sell,
          `Reversal · SMS buy failed (${service}/${country})`,
          "reversal_sms",
          null,
        );
        return {
          status: 200,
          body: { error: up?.error || "Upstream SMS purchase failed" },
        };
      }

      await admin.from("sms_orders").insert({
        user_id: userId,
        upstream_id: String(up.id),
        service,
        service_name: String(params.service_name || service.toUpperCase()),
        country,
        country_name: String(offer.name || country.toUpperCase()),
        number: String(up.number || ""),
        cost: r4(Number(up.price ?? cost)),
        sell,
        markup_pct: markupPct,
        auto_retry: autoRetry,
        status: String(up.status || "waiting"),
        code: null,
        sms: null,
        retry_id: null,
        parent_id: null,
        attempt: 1,
        refunded_amount: 0,
        expires_at: up.expires_at ?? null,
      });

      return {
        status: 200,
        body: mode === "v2" ? { ...up, price: sell.toFixed(2) } : up,
      };
    }

    // ── SMS: sms_status ────────────────────────────────────────────────────
    case "sms_status": {
      if (params.ids != null) {
        const ids = toIdList(params.ids);
        if (ids.length === 0) {
          return { status: 200, body: { error: "Incorrect order ID" } };
        }
        let query = admin
          .from("sms_orders")
          .select("*")
          .in("upstream_id", ids);
        if (!isAdmin) query = query.eq("user_id", userId);
        const { data: rows } = await query;

        // deno-lint-ignore no-explicit-any
        const rowMap = new Map<string, any>();
        for (const r of rows || []) {
          rowMap.set(String(r.upstream_id), r);
        }

        const ownedIds = isAdmin ? ids : ids.filter((id) => rowMap.has(id));
        // deno-lint-ignore no-explicit-any
        const result: Record<string, any> = {};

        if (ownedIds.length > 0) {
          const up = await callUpstream(
            "sms_status",
            { ids: ownedIds.join(",") },
            baseUrl,
          );
          if (up && !up.error && typeof up === "object") {
            for (const id of ownedIds) {
              const entry = up[id];
              const row = rowMap.get(id);
              if (entry && !entry.error && row) {
                await syncSmsOrderStatus(ctx, row, entry);
              }
              result[id] = entry ?? { error: "Incorrect order ID" };
            }
          } else {
            return {
              status: 200,
              body: up?.error ? up : { error: "Failed to check SMS status" },
            };
          }
        }

        for (const id of ids) {
          if (!(id in result)) {
            result[id] = { error: "Incorrect order ID" };
          }
        }
        return { status: 200, body: result };
      }

      const id = String(params.id ?? "").trim();
      if (!id) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      let query = admin
        .from("sms_orders")
        .select("*")
        .eq("upstream_id", id);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();

      if (!isAdmin && !row) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }

      const up = await callUpstream("sms_status", { id }, baseUrl);
      if (up && !up.error && row) {
        await syncSmsOrderStatus(ctx, row, up);
      }
      return { status: 200, body: up };
    }

    // ── SMS: sms_cancel ────────────────────────────────────────────────────
    case "sms_cancel": {
      const id = String(params.id ?? "").trim();
      if (!id) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      let query = admin
        .from("sms_orders")
        .select("*")
        .eq("upstream_id", id);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();

      if (!row) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      if (row.status === "received") {
        return { status: 200, body: { error: "Order already completed" } };
      }
      if (row.status !== "waiting") {
        return {
          status: 200,
          body: { error: `Order cannot be cancelled (status: ${row.status})` },
        };
      }
      if (Date.now() - new Date(row.created_at).getTime() < 120_000) {
        return {
          status: 200,
          body: { error: "Cancel is available 2 minutes after purchase" },
        };
      }

      const up = await callUpstream("sms_cancel", { id }, baseUrl);
      if (up && !up.error) {
        const sellAmt = r2(Number(row.sell));
        if (sellAmt > 0) {
          await creditWallet(
            admin,
            row.user_id,
            sellAmt,
            `SMS number cancelled · #${row.upstream_id}`,
            "refund_sms",
            String(row.upstream_id),
          );
        }
        await admin
          .from("sms_orders")
          .update({
            status: "cancelled",
            refunded_amount: Math.max(Number(row.refunded_amount ?? 0), sellAmt),
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);
      }
      return { status: 200, body: up };
    }

    // ── Email: email_domains ───────────────────────────────────────────────
    case "email_domains": {
      const site = String(params.site ?? "").trim();
      if (!site) {
        return { status: 200, body: { error: "Site is required" } };
      }
      const res = await callUpstream("email_domains", { site }, baseUrl);
      if (mode === "v2" && Array.isArray(res)) {
        const pct = getMarkupPct("email", settings);
        // deno-lint-ignore no-explicit-any
        return {
          status: 200,
          body: res.map((d: any) => ({
            ...d,
            price: applyMarkup(d.price, pct).toFixed(2),
          })),
        };
      }
      return { status: 200, body: res };
    }

    // ── Email: email_buy ───────────────────────────────────────────────────
    case "email_buy": {
      const site = String(params.site ?? "").trim().toLowerCase();
      const domain = String(params.domain ?? "").trim();
      if (!site) {
        return { status: 200, body: { error: "Site is required" } };
      }
      if (!domain) {
        return { status: 200, body: { error: "Incorrect domain" } };
      }

      const domains = await callUpstream("email_domains", { site }, baseUrl);
      if (!Array.isArray(domains)) {
        return {
          status: 200,
          body: { error: domains?.error || "Could not fetch domains" },
        };
      }
      // deno-lint-ignore no-explicit-any
      const offer = domains.find((d: any) => String(d.domain) === domain);
      if (!offer) {
        return { status: 200, body: { error: "Incorrect domain" } };
      }
      if (Number(offer.count ?? 0) <= 0) {
        return { status: 200, body: { error: "No emails available" } };
      }

      const { cost, sell: computedSell, markupPct } = computeSell(
        offer.price,
        "email",
        settings,
      );
      const sell = computedSell > 0 ? computedSell : 0.01;

      const debit = await debitWallet(
        admin,
        userId,
        sell,
        `Email inbox · ${site} (${domain})`,
        "email_buy",
        null,
      );
      if (!debit.ok) {
        return { status: 200, body: { error: debit.error } };
      }

      const up = await callUpstream("email_buy", { site, domain }, baseUrl);
      if (!up || up.error || up.id == null) {
        await creditWallet(
          admin,
          userId,
          sell,
          `Reversal · Email buy failed (${site}/${domain})`,
          "reversal_email",
          null,
        );
        return {
          status: 200,
          body: { error: up?.error || "Upstream email purchase failed" },
        };
      }

      await admin.from("email_orders").insert({
        user_id: userId,
        upstream_id: String(up.id),
        site,
        domain,
        email: String(up.email || ""),
        cost: r4(Number(up.price ?? cost)),
        sell,
        markup_pct: markupPct,
        status: String(up.status || "waiting"),
        code: null,
        message: null,
        refunded_amount: 0,
        expires_at: up.expires_at ?? null,
      });

      return {
        status: 200,
        body: mode === "v2" ? { ...up, price: sell.toFixed(2) } : up,
      };
    }

    // ── Email: email_status ────────────────────────────────────────────────
    case "email_status": {
      if (params.ids != null) {
        const ids = toIdList(params.ids);
        if (ids.length === 0) {
          return { status: 200, body: { error: "Incorrect order ID" } };
        }
        let query = admin
          .from("email_orders")
          .select("*")
          .in("upstream_id", ids);
        if (!isAdmin) query = query.eq("user_id", userId);
        const { data: rows } = await query;

        // deno-lint-ignore no-explicit-any
        const rowMap = new Map<string, any>();
        for (const r of rows || []) {
          rowMap.set(String(r.upstream_id), r);
        }

        const ownedIds = isAdmin ? ids : ids.filter((id) => rowMap.has(id));
        // deno-lint-ignore no-explicit-any
        const result: Record<string, any> = {};

        if (ownedIds.length > 0) {
          const up = await callUpstream(
            "email_status",
            { ids: ownedIds.join(",") },
            baseUrl,
          );
          if (up && !up.error && typeof up === "object") {
            for (const id of ownedIds) {
              const entry = up[id];
              const row = rowMap.get(id);
              if (entry && !entry.error && row) {
                await syncEmailOrderStatus(ctx, row, entry);
              }
              result[id] = entry ?? { error: "Incorrect order ID" };
            }
          } else {
            return {
              status: 200,
              body: up?.error ? up : { error: "Failed to check email status" },
            };
          }
        }

        for (const id of ids) {
          if (!(id in result)) {
            result[id] = { error: "Incorrect order ID" };
          }
        }
        return { status: 200, body: result };
      }

      const id = String(params.id ?? "").trim();
      if (!id) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      let query = admin
        .from("email_orders")
        .select("*")
        .eq("upstream_id", id);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();

      if (!isAdmin && !row) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }

      const up = await callUpstream("email_status", { id }, baseUrl);
      if (up && !up.error && row) {
        await syncEmailOrderStatus(ctx, row, up);
      }
      return { status: 200, body: up };
    }

    // ── Email: email_cancel ────────────────────────────────────────────────
    case "email_cancel": {
      const id = String(params.id ?? "").trim();
      if (!id) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      let query = admin
        .from("email_orders")
        .select("*")
        .eq("upstream_id", id);
      if (!isAdmin) query = query.eq("user_id", userId);
      const { data: row } = await query.maybeSingle();

      if (!row) {
        return { status: 200, body: { error: "Incorrect order ID" } };
      }
      if (row.status === "received") {
        return { status: 200, body: { error: "Order already completed" } };
      }
      if (row.status !== "waiting") {
        return {
          status: 200,
          body: { error: `Order cannot be cancelled (status: ${row.status})` },
        };
      }
      if (Date.now() - new Date(row.created_at).getTime() < 120_000) {
        return {
          status: 200,
          body: { error: "Cancel is available 2 minutes after purchase" },
        };
      }

      const up = await callUpstream("email_cancel", { id }, baseUrl);
      if (up && !up.error) {
        const sellAmt = r2(Number(row.sell));
        if (sellAmt > 0) {
          await creditWallet(
            admin,
            row.user_id,
            sellAmt,
            `Email inbox cancelled · #${row.upstream_id}`,
            "refund_email",
            String(row.upstream_id),
          );
        }
        await admin
          .from("email_orders")
          .update({
            status: "cancelled",
            refunded_amount: Math.max(Number(row.refunded_amount ?? 0), sellAmt),
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);
      }
      return { status: 200, body: up };
    }

    default:
      return { status: 200, body: { error: "Incorrect request" } };
  }
}
