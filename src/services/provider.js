/**
 * ─────────────────────────────────────────────────────────────────────────────
 * src/services/provider.js — reseller client for smmlockedin.com API v2 (GHS)
 * ─────────────────────────────────────────────────────────────────────────────
 * The browser NEVER talks to smmlockedin.com and never sees the API key.
 *
 * When Supabase is configured (`isSupabaseConfigured`), every action goes
 * through the `reseller-proxy` Edge Function (`supabase.functions.invoke`),
 * `reseller_settings` is loaded from / persisted to Postgres, and order
 * history is read from Postgres (`smm_orders`, `smm_refills`, `sms_orders`,
 * `email_orders` with `profiles(org_name, email)` join). After order
 * mutations/status checks, history refreshes and `nxb:wallet-refresh` is
 * dispatched so WalletProvider updates cash & ledger immediately.
 *
 * When Supabase is NOT configured, the full local mock implementation is used
 * so local demo mode continues to work cleanly.
 */
import { useSyncExternalStore } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import {
  CURRENCY, TYPE_FIELDS, SMM_SERVICES, SMS_SERVICES, SMS_COUNTRIES, SMS_OFFERS, emailDomainsFor,
  SEED_SMM_ORDERS, SEED_REFILLS, SEED_SMS_ORDERS, SEED_EMAIL_ORDERS, UPSTREAM_BALANCE,
} from "../data/resellerMock";

const hasLS = typeof window !== "undefined" && typeof localStorage !== "undefined";
const load = (k, fallback) => { try { const v = hasLS && localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
const save = (k, v) => { try { hasLS && localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const clone = (v) => JSON.parse(JSON.stringify(v));
const latency = () => new Promise((r) => setTimeout(r, 250 + Math.random() * 1250));
const rint = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const r2 = (n) => Math.round(Number(n) * 100) / 100;
const r4 = (n) => Math.round(Number(n) * 10000) / 10000;
const now = () => Date.now();
const iso = (ms) => new Date(ms).toISOString();
const toList = (v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((x) => String(x).trim()).filter(Boolean);
const lines = (v) => String(v ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

// ── Settings (markup + enabled services + provider config) ───────────────────
const SETTINGS_KEY = "nxb.reseller.settings.v1";
const DEFAULT_SETTINGS = {
  global: 25,
  overrides: {},
  disabled: [],
  baseUrl: "https://smmlockedin.com/api/v2",
  autoSync: true,
  syncEvery: 60,
  lowBalance: 500,
  keyHint: "",
  updatedAt: null,
};

let settings = isSupabaseConfigured
  ? { ...DEFAULT_SETTINGS }
  : { ...DEFAULT_SETTINGS, ...load(SETTINGS_KEY, {}) };
const settingsSubs = new Set();

function notifySettings() {
  settingsSubs.forEach((f) => f());
}

function setSettingsLocal(next) {
  settings = { ...settings, ...next };
  if (!isSupabaseConfigured) save(SETTINGS_KEY, settings);
  notifySettings();
}

function mapSettingsRow(row) {
  if (!row) return {};
  return {
    global: Number(row.global_markup ?? 25),
    overrides: row.category_overrides && typeof row.category_overrides === "object" ? row.category_overrides : {},
    disabled: Array.isArray(row.disabled_services) ? row.disabled_services.map(Number) : [],
    baseUrl: row.base_url || DEFAULT_SETTINGS.baseUrl,
    autoSync: row.auto_sync ?? true,
    syncEvery: Number(row.sync_every_mins ?? 60),
    lowBalance: Number(row.low_balance_threshold ?? 500),
    keyHint: row.key_hint || "",
    updatedAt: row.updated_at || null,
  };
}

async function loadSettingsFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) return;
    const { data, error } = await supabase
      .from("reseller_settings")
      .select("id, base_url, global_markup, category_overrides, disabled_services, auto_sync, sync_every_mins, low_balance_threshold, key_hint, updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      console.error("Failed to load reseller_settings:", error.message);
      return;
    }
    if (data) setSettingsLocal(mapSettingsRow(data));
  } catch (err) {
    console.error("Error loading reseller_settings:", err);
  }
}

async function persistSettingsToSupabase(dbPatch) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, data: settings };
  try {
    const payload = { ...dbPatch, updated_at: new Date().toISOString() };
    const { data, error } = await supabase
      .from("reseller_settings")
      .update(payload)
      .eq("id", 1)
      .select("id, base_url, global_markup, category_overrides, disabled_services, auto_sync, sync_every_mins, low_balance_threshold, key_hint, updated_at")
      .single();
    if (error) return { error: error.message || "Failed to save provider settings" };
    if (data) setSettingsLocal(mapSettingsRow(data));
    return { ok: true, data: settings };
  } catch (err) {
    return { error: err?.message || "Failed to save provider settings" };
  }
}

export const applyMarkup = (rate, pct) => r4(Number(rate) * (1 + (Number(pct) || 0) / 100));

export function getMarkup(category) {
  const o = category != null ? settings.overrides[category] : undefined;
  return o != null && o !== "" ? Number(o) : Number(settings.global);
}

export function setMarkup(pct, category) {
  if (category == null) {
    const nextGlobal = Number(pct) || 0;
    setSettingsLocal({ global: nextGlobal });
    if (isSupabaseConfigured) {
      persistSettingsToSupabase({ global_markup: nextGlobal });
    }
    return;
  }
  const overrides = { ...settings.overrides };
  if (pct == null || pct === "") delete overrides[category];
  else overrides[category] = Number(pct);
  setSettingsLocal({ overrides });
  if (isSupabaseConfigured) {
    persistSettingsToSupabase({ category_overrides: overrides });
  }
}

export const getMarkupConfig = () => ({ global: settings.global, overrides: { ...settings.overrides } });
export const getDisabledServices = () => [...settings.disabled];
export const isServiceEnabled = (id) => !settings.disabled.includes(Number(id));

export function setServiceEnabled(id, enabled) {
  const set = new Set(settings.disabled);
  enabled ? set.delete(Number(id)) : set.add(Number(id));
  const disabled = [...set];
  setSettingsLocal({ disabled });
  if (isSupabaseConfigured) {
    persistSettingsToSupabase({ disabled_services: disabled });
  }
}

export async function saveProviderSettings(patch = {}) {
  const localPatch = {};
  const dbPatch = {};

  if (patch.baseUrl !== undefined || patch.base_url !== undefined) {
    const val = String(patch.baseUrl ?? patch.base_url ?? "").trim() || DEFAULT_SETTINGS.baseUrl;
    localPatch.baseUrl = val;
    dbPatch.base_url = val;
  }
  if (patch.global !== undefined || patch.global_markup !== undefined) {
    const val = Number(patch.global ?? patch.global_markup) || 0;
    localPatch.global = val;
    dbPatch.global_markup = val;
  }
  if (patch.overrides !== undefined || patch.category_overrides !== undefined) {
    const val = patch.overrides ?? patch.category_overrides ?? {};
    localPatch.overrides = { ...val };
    dbPatch.category_overrides = { ...val };
  }
  if (patch.disabled !== undefined || patch.disabled_services !== undefined) {
    const val = (patch.disabled ?? patch.disabled_services ?? []).map(Number);
    localPatch.disabled = val;
    dbPatch.disabled_services = val;
  }
  if (patch.autoSync !== undefined || patch.auto_sync !== undefined) {
    const val = Boolean(patch.autoSync ?? patch.auto_sync);
    localPatch.autoSync = val;
    dbPatch.auto_sync = val;
  }
  if (patch.syncEvery !== undefined || patch.sync_every_mins !== undefined) {
    const val = Number(patch.syncEvery ?? patch.sync_every_mins) || 60;
    localPatch.syncEvery = val;
    dbPatch.sync_every_mins = val;
  }
  if (patch.lowBalance !== undefined || patch.low_balance_threshold !== undefined) {
    const val = Number(patch.lowBalance ?? patch.low_balance_threshold);
    localPatch.lowBalance = Number.isFinite(val) ? val : 0;
    dbPatch.low_balance_threshold = localPatch.lowBalance;
  }
  if (patch.keyHint !== undefined || patch.key_hint !== undefined) {
    const val = String(patch.keyHint ?? patch.key_hint ?? "");
    localPatch.keyHint = val;
    dbPatch.key_hint = val;
  }

  setSettingsLocal(localPatch);

  if (isSupabaseConfigured) {
    return persistSettingsToSupabase(dbPatch);
  }
  return { ok: true, data: settings };
}

export async function testProviderConnection() {
  if (isSupabaseConfigured && supabase) {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const res = await invokeProxy("admin_test_connection", {});
    const elapsed = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0);
    if (res?.error) {
      return {
        ok: false,
        ms: res.ms ?? elapsed,
        balance: null,
        currency: CURRENCY,
        hasKey: res.hasKey ?? false,
        error: res.error,
      };
    }
    return {
      ok: Boolean(res?.ok ?? true),
      ms: res?.ms ?? elapsed,
      balance: res?.balance ?? null,
      currency: res?.currency || CURRENCY,
      hasKey: Boolean(res?.hasKey ?? true),
      error: null,
    };
  }

  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const r = await call("balance");
  const ms = Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0);
  if (r.error) return { ok: false, ms, balance: null, currency: CURRENCY, hasKey: false, error: r.error };
  return { ok: true, ms, balance: r.balance, currency: r.currency || CURRENCY, hasKey: true, error: null };
}

export const subscribeMarkup = (fn) => { settingsSubs.add(fn); return () => settingsSubs.delete(fn); };
export const useResellerSettings = () => useSyncExternalStore(subscribeMarkup, () => settings, () => settings);

export const sellPrice = (cost, category) => r2(applyMarkup(cost, getMarkup(category)));
const smmCost = (svc, quantity, runs = 1) =>
  svc.type === "Package" || svc.type === "Custom Comments Package" ? Number(svc.rate) * Math.max(1, Number(runs) || 1)
    : (Number(svc.rate) * (Number(quantity) || 0) * Math.max(1, Number(runs) || 1)) / 1000;
export function quoteSmm(svc, quantity, runs = 1) {
  if (!svc) return { cost: 0, sell: 0 };
  const cost = smmCost(svc, quantity, runs);
  return { cost: r4(cost), sell: sellPrice(cost, svc.category) };
}

// ── Order store (live Supabase cache OR localStorage mock) ───────────────────
const STORE_KEY = "nxb.reseller.store.v1";
function seedStore() {
  const t = now();
  return {
    balance: UPSTREAM_BALANCE,
    smm: SEED_SMM_ORDERS.map((o) => ({ ...o, runs: 1, refunded: true, t_start: t - 60000, t_done: o.status === "In progress" ? t + rint(40, 90) * 1000 : t, outcome: "Completed" })),
    refills: SEED_REFILLS.map((r) => ({ ...r, t_start: t - 60000, t_done: r.status === "In progress" ? t + 45000 : t, outcome: "Completed" })),
    sms: SEED_SMS_ORDERS.map((o) => ({ ...o, parent_id: null, attempt: 1, refunded: true })),
    email: SEED_EMAIL_ORDERS.map((o) => ({ ...o, refunded: true })),
    pendingRefunds: [],
    seq: { smm: 23600, refill: 1000, sms: 71100, email: 52100 },
  };
}
let db = isSupabaseConfigured ? { balance: 0, smm: [], refills: [], sms: [], email: [], pendingRefunds: [], seq: {} } : (load(STORE_KEY, null) || seedStore());
let liveHistory = { smm: [], refills: [], sms: [], email: [] };
let version = 0;
const storeSubs = new Set();
const refundSubs = new Set();

function notifyStore() {
  version++;
  storeSubs.forEach((f) => f());
}
function commit() {
  if (!isSupabaseConfigured) save(STORE_KEY, db);
  notifyStore();
}
export const subscribe = (fn) => { storeSubs.add(fn); return () => storeSubs.delete(fn); };

function emitRefund(product, id, amount, memo) {
  const amt = r2(amount);
  if (amt <= 0) return;
  const ev = { product, id, amount: amt, memo };
  if (refundSubs.size) refundSubs.forEach((f) => f(ev)); else db.pendingRefunds.push(ev);
}
/** Subscribe to refunds (WalletProvider does this). Flushes refunds queued while nobody listened. */
export function onRefund(fn) {
  refundSubs.add(fn);
  if (!isSupabaseConfigured && db.pendingRefunds.length) {
    const q = db.pendingRefunds;
    db.pendingRefunds = [];
    q.forEach(fn);
    commit();
  }
  return () => refundSubs.delete(fn);
}

function toId(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && String(n) === String(v).trim() ? n : v;
}

function mapSmmRow(r) {
  return {
    order: toId(r.upstream_order_id),
    service: Number(r.service_id),
    name: r.service_name,
    category: r.category,
    type: r.service_type,
    link: r.link,
    quantity: Number(r.quantity ?? 0),
    runs: Number(r.runs ?? 1),
    cost: Number(r.cost ?? 0),
    sell: Number(r.sell ?? 0),
    status: r.status,
    start_count: Number(r.start_count ?? 0),
    remains: Number(r.remains ?? 0),
    refunded_amount: Number(r.refunded_amount ?? 0),
    created_at: r.created_at,
    org_name: r.profiles?.org_name || r.profiles?.email || null,
    user_email: r.profiles?.email || null,
  };
}

function mapRefillRow(r) {
  return {
    refill: toId(r.upstream_refill_id),
    order: toId(r.upstream_order_id),
    status: r.status,
    created_at: r.created_at,
  };
}

function mapSmsRow(r) {
  return {
    id: toId(r.upstream_id),
    service: r.service,
    service_name: r.service_name,
    country: r.country,
    country_name: r.country_name,
    number: r.number,
    cost: Number(r.cost ?? 0),
    sell: Number(r.sell ?? 0),
    status: r.status,
    code: r.code ?? null,
    sms: r.sms ?? null,
    retry_id: toId(r.retry_id),
    parent_id: toId(r.parent_id),
    attempt: Number(r.attempt ?? 1),
    refunded_amount: Number(r.refunded_amount ?? 0),
    created_at: r.created_at,
    expires_at: r.expires_at,
    org_name: r.profiles?.org_name || r.profiles?.email || null,
    user_email: r.profiles?.email || null,
  };
}

function mapEmailRow(r) {
  return {
    id: toId(r.upstream_id),
    site: r.site,
    domain: r.domain,
    email: r.email,
    cost: Number(r.cost ?? 0),
    sell: Number(r.sell ?? 0),
    status: r.status,
    code: r.code ?? null,
    message: r.message ?? null,
    refunded_amount: Number(r.refunded_amount ?? 0),
    created_at: r.created_at,
    expires_at: r.expires_at,
    org_name: r.profiles?.org_name || r.profiles?.email || null,
    user_email: r.profiles?.email || null,
  };
}

async function refreshLiveHistory() {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) {
      liveHistory = { smm: [], refills: [], sms: [], email: [] };
      notifyStore();
      return;
    }

    const [smmRes, refillsRes, smsRes, emailRes] = await Promise.all([
      supabase
        .from("smm_orders")
        .select("upstream_order_id, service_id, service_name, category, service_type, link, quantity, runs, cost, sell, status, start_count, remains, refunded_amount, created_at, profiles(org_name, email)")
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("smm_refills")
        .select("upstream_refill_id, upstream_order_id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("sms_orders")
        .select("upstream_id, service, service_name, country, country_name, number, cost, sell, status, code, sms, retry_id, parent_id, attempt, refunded_amount, expires_at, created_at, profiles(org_name, email)")
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("email_orders")
        .select("upstream_id, site, domain, email, cost, sell, status, code, message, refunded_amount, expires_at, created_at, profiles(org_name, email)")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);

    liveHistory = {
      smm: smmRes.error ? liveHistory.smm : (smmRes.data || []).map(mapSmmRow),
      refills: refillsRes.error ? liveHistory.refills : (refillsRes.data || []).map(mapRefillRow),
      sms: smsRes.error ? liveHistory.sms : (smsRes.data || []).map(mapSmsRow),
      email: emailRes.error ? liveHistory.email : (emailRes.data || []).map(mapEmailRow),
    };
    notifyStore();
  } catch (err) {
    console.error("Failed to refresh reseller history:", err);
  }
}

// Hydrate settings and history only when a user is signed in
if (isSupabaseConfigured && supabase && typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      setTimeout(() => {
        loadSettingsFromSupabase();
        refreshLiveHistory();
      }, 0);
    } else {
      liveHistory = { smm: [], refills: [], sms: [], email: [] };
      notifyStore();
    }
  });
}

const svcById = (id) => SMM_SERVICES.find((s) => s.service === Number(id));

// ── Time-based progression (mock mode only) ──────────────────────────────────
function tick() {
  if (isSupabaseConfigured) return;
  const t = now();
  let changed = false;
  for (const o of db.smm) {
    if (o.status === "Pending" && t >= o.t_start) { o.status = "In progress"; o.start_count = rint(80, 25000); changed = true; }
    if (o.status === "In progress") {
      const total = o.quantity * (o.runs || 1);
      if (t >= o.t_done) {
        o.status = o.outcome;
        o.remains = o.outcome === "Partial" ? rint(Math.ceil(total * 0.05), Math.ceil(total * 0.4)) : 0;
        if (o.outcome === "Partial" && !o.refunded) { o.refunded = true; emitRefund("smm", o.order, (o.sell * o.remains) / total, `Partial refund · order #${o.order}`); }
      } else {
        const p = Math.max(0, Math.min(1, (t - o.t_start) / (o.t_done - o.t_start)));
        o.remains = Math.max(1, Math.round(total * (1 - p)));
      }
      changed = true;
    }
  }
  for (const r of db.refills) {
    if (r.status === "Pending" && t >= r.t_start) { r.status = "In progress"; changed = true; }
    if (r.status === "In progress" && t >= r.t_done) { r.status = r.outcome; changed = true; }
  }
  for (const o of [...db.sms]) {
    if (o.status !== "waiting" || t < o.t_resolve) continue;
    changed = true;
    if (o.outcome === "received") {
      o.status = "received"; o.code = String(rint(10000, 999999));
      o.sms = `Your ${o.service_name} verification code is ${o.code}. Do not share it.`;
      continue;
    }
    // failed number → retry or refund
    const offers = SMS_OFFERS[o.service] || [];
    const offer = offers.find((x) => x.country === o.country);
    const nextPrice = r2(Number(offer?.price || o.cost) * (1 + Math.random() * 0.3));
    if (o.auto_retry && o.attempt < 3 && nextPrice <= o.base_price * 1.5 && offer?.count) {
      const n = createSms({ service: o.service, country: o.country, cost: nextPrice, sell: o.sell, auto_retry: 1, attempt: o.attempt + 1, parent_id: o.id, base_price: o.base_price });
      o.status = "refunded"; o.retry_id = n.id; o.refunded = true; // charge carries to retry
      db.balance = r4(db.balance + o.cost - n.cost);
    } else {
      o.status = o.outcome === "failed" ? "failed" : "refunded";
      db.balance = r4(db.balance + o.cost);
      if (!o.refunded) { o.refunded = true; emitRefund("sms", o.id, o.sell, `SMS number refunded · #${o.id}`); }
    }
  }
  for (const o of db.email) {
    if (o.status !== "waiting" || t < o.t_resolve) continue;
    changed = true;
    if (o.outcome === "received") {
      o.status = "received"; o.code = String(rint(100000, 999999));
      o.message = `Your ${o.site} verification code is ${o.code}`;
    } else {
      o.status = "refunded"; db.balance = r4(db.balance + o.cost);
      if (!o.refunded) { o.refunded = true; emitRefund("email", o.id, o.sell, `Email inbox refunded · #${o.id}`); }
    }
  }
  if (changed) commit();
}
if (!isSupabaseConfigured && typeof window !== "undefined") { setInterval(tick, 1000); }

// ── Snapshots / views ────────────────────────────────────────────────────────
const smmView = (o) => ({ charge: Number(o.cost).toFixed(5), start_count: String(o.start_count ?? 0), status: o.status, remains: String(o.remains ?? 0), currency: CURRENCY });
const smsView = (o) => ({ id: o.id, number: o.number, service: o.service, country: o.country, status: o.status, code: o.code, sms: o.sms, retry_id: o.retry_id, expires_at: o.expires_at });
const emailView = (o) => ({ id: o.id, email: o.email, site: o.site, status: o.status, code: o.code, message: o.message, expires_at: o.expires_at });
const strip = ({ t_start, t_done, t_resolve, outcome, refunded, seeded, auto_retry, base_price, ...rest }) => rest; // eslint-disable-line no-unused-vars

export const history = {
  smm: () => (isSupabaseConfigured ? liveHistory.smm : db.smm.map(strip).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))),
  refills: () => (isSupabaseConfigured ? liveHistory.refills : db.refills.map(strip).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))),
  sms: () => (isSupabaseConfigured ? liveHistory.sms : db.sms.map(strip).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))),
  email: () => (isSupabaseConfigured ? liveHistory.email : db.email.map(strip).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))),
};
const histCache = {};
export function useHistory(kind) {
  return useSyncExternalStore(subscribe, () => {
    const c = histCache[kind];
    if (c && c.v === version) return c.data;
    const data = history[kind]();
    histCache[kind] = { v: version, data };
    return data;
  });
}

// ── Mock action handlers (used only when !isSupabaseConfigured) ──────────────
function createSms({ service, country, cost, sell, auto_retry, attempt = 1, parent_id = null, base_price }) {
  const c = SMS_COUNTRIES.find((x) => x.country === country);
  const s = SMS_SERVICES.find((x) => x.service === service);
  const t = now();
  const id = ++db.seq.sms;
  const roll = Math.random();
  const o = {
    id, service, service_name: s.name, country, country_name: c.name,
    number: c.dial + Array.from({ length: c.len }, (_, k) => (k === 0 ? rint(2, 9) : rint(0, 9))).join(""),
    cost: r4(cost), sell: r2(sell), status: "waiting", code: null, sms: null, retry_id: null, parent_id, attempt,
    auto_retry: auto_retry ? 1 : 0, base_price: base_price ?? r4(cost),
    created_at: iso(t), expires_at: iso(t + 20 * 60000), t_resolve: t + rint(15, 25) * 1000,
    outcome: roll < 0.72 ? "received" : roll < 0.95 ? "refunded" : "failed", refunded: false,
  };
  db.sms.push(o);
  return o;
}

const H = {
  // SMM
  services: () => SMM_SERVICES.map((s) => ({ ...s })),
  add: (p) => {
    const svc = svcById(p.service);
    if (!svc) return { error: "Incorrect service ID" };
    if (!isServiceEnabled(svc.service)) return { error: "Service is disabled" };
    const fields = TYPE_FIELDS[svc.type] || ["link", "quantity"];
    if (fields.includes("link") && !String(p.link || "").trim()) return { error: "Link is required" };
    let quantity = Number(p.quantity) || 0;
    if (svc.type === "Custom Comments" || svc.type === "Custom Comments Package") {
      quantity = lines(p.comments).length;
      if (!quantity) return { error: "Comments are required" };
    } else if (svc.type === "Mentions Custom List") {
      quantity = lines(p.usernames).length;
      if (!quantity) return { error: "Usernames are required" };
    }
    if (svc.type.startsWith("Package") || svc.type === "Package") quantity = 1;
    for (const f of ["usernames", "hashtags", "hashtag", "username", "media", "answer_number", "groups"]) {
      if (fields.includes(f) && !String(p[f] ?? "").trim()) return { error: `${f.replace("_", " ")} is required` };
    }
    if (svc.type !== "Package") {
      if (quantity < Number(svc.min)) return { error: `Quantity less than minimal ${svc.min}` };
      if (quantity > Number(svc.max)) return { error: `Quantity more than maximal ${svc.max}` };
    }
    const runs = p.runs ? Number(p.runs) : 1;
    if (p.runs && !svc.dripfeed) return { error: "Drip-feed is not available for this service" };
    if (p.runs && (runs < 2 || !Number(p.interval))) return { error: "Incorrect runs or interval" };
    const { cost, sell } = quoteSmm(svc, quantity, runs);
    if (cost > db.balance) return { error: "Not enough funds on balance" };
    db.balance = r4(db.balance - cost);
    const t = now();
    const start = t + rint(6, 12) * 1000;
    const order = (db.seq.smm += rint(1, 4));
    db.smm.push({
      order, service: svc.service, name: svc.name, category: svc.category, type: svc.type, link: String(p.link || p.username || ""),
      quantity, runs, interval: p.interval ? Number(p.interval) : null, cost, sell, status: "Pending", start_count: 0, remains: quantity * runs,
      created_at: iso(t), t_start: start, t_done: start + rint(25, 70) * 1000 * (runs > 1 ? 1.5 : 1),
      outcome: Math.random() < 0.15 ? "Partial" : "Completed", refunded: false,
      extra: Object.fromEntries(["comments", "usernames", "username", "hashtags", "hashtag", "media", "answer_number", "groups"].filter((k) => p[k] != null && p[k] !== "").map((k) => [k, p[k]])),
    });
    commit();
    return { order };
  },
  status: ({ order }) => { const o = db.smm.find((x) => x.order === Number(order)); return o ? smmView(o) : { error: "Incorrect order ID" }; },
  statusMany: ({ orders }) => {
    const ids = toList(orders);
    if (ids.length > 100) return { error: "Maximum 100 orders per request" };
    return Object.fromEntries(ids.map((id) => { const o = db.smm.find((x) => x.order === Number(id)); return [id, o ? smmView(o) : { error: "Incorrect order ID" }]; }));
  },
  refill: ({ order, orders }) => {
    const one = (id) => {
      const o = db.smm.find((x) => x.order === Number(id));
      if (!o) return { error: "Incorrect order ID" };
      if (!svcById(o.service)?.refill) return { error: "Refill is not available for this service" };
      if (o.status !== "Completed" && o.status !== "Partial") return { error: "Order is not eligible for refill yet" };
      if (db.refills.some((r) => r.order === o.order && (r.status === "Pending" || r.status === "In progress"))) return { error: "Refill is already in progress for this order" };
      const t = now();
      const refill = ++db.seq.refill;
      db.refills.push({ refill, order: o.order, status: "Pending", created_at: iso(t), t_start: t + 8000, t_done: t + rint(30, 60) * 1000, outcome: Math.random() < 0.85 ? "Completed" : "Rejected" });
      return refill;
    };
    if (orders != null) {
      const res = toList(orders).map((id) => { return { order: Number(id), refill: one(id) }; });
      commit(); return res;
    }
    const r = one(order); commit();
    return typeof r === "number" ? { refill: String(r) } : r;
  },
  refillStatus: ({ refill, refills }) => {
    const find = (id) => db.refills.find((r) => r.refill === Number(id));
    if (refills != null) return toList(refills).map((id) => { const r = find(id); return { refill: Number(id), status: r ? r.status : { error: "Refill not found" } }; });
    const r = find(refill); return r ? { status: r.status } : { error: "Refill not found" };
  },
  cancel: ({ orders }) => {
    const res = toList(orders).map((id) => {
      const o = db.smm.find((x) => x.order === Number(id));
      if (!o) return { order: Number(id), cancel: { error: "Incorrect order ID" } };
      if (!svcById(o.service)?.cancel) return { order: o.order, cancel: { error: "Cancel is not available for this service" } };
      if (o.status !== "Pending" && o.status !== "In progress") return { order: o.order, cancel: { error: `Order cannot be canceled (status: ${o.status})` } };
      const total = o.quantity * (o.runs || 1);
      const remains = o.status === "Pending" ? total : o.remains;
      o.status = "Canceled"; o.remains = remains;
      db.balance = r4(db.balance + (o.cost * remains) / total);
      if (!o.refunded) { o.refunded = true; emitRefund("smm", o.order, (o.sell * remains) / total, `Canceled order refund · #${o.order}`); }
      return { order: o.order, cancel: 1 };
    });
    commit();
    return res;
  },
  balance: () => ({ balance: Number(db.balance).toFixed(5), currency: CURRENCY }),

  // SMS
  sms_services: () => SMS_SERVICES.map((s) => {
    const inStock = SMS_OFFERS[s.service].filter((o) => o.count);
    return { service: s.service, name: s.name, price_from: Math.min(...inStock.map((o) => Number(o.price))).toFixed(2), count: inStock.reduce((a, o) => a + o.count, 0) };
  }),
  sms_countries: ({ service }) => {
    const rows = SMS_OFFERS[service];
    return rows ? rows.map((r) => ({ ...r })) : { error: "Incorrect service" };
  },
  sms_buy: ({ service, country, auto_retry }) => {
    const rows = SMS_OFFERS[service];
    if (!rows) return { error: "Incorrect service" };
    const offer = rows.find((r) => r.country === country);
    if (!offer) return { error: "Incorrect country" };
    if (!offer.count) return { error: "No numbers available" };
    if (Number(offer.price) > db.balance) return { error: "Not enough funds on balance" };
    db.balance = r4(db.balance - Number(offer.price));
    offer.count -= 1;
    const o = createSms({ service, country, cost: Number(offer.price), sell: sellPrice(offer.price, "sms"), auto_retry: Number(auto_retry) === 1 });
    commit();
    return { id: o.id, number: o.number, service, country, price: Number(o.cost).toFixed(2), currency: CURRENCY, status: o.status, expires_at: o.expires_at };
  },
  sms_status: ({ id, ids }) => {
    const find = (x) => db.sms.find((o) => o.id === Number(x));
    if (ids != null) return Object.fromEntries(toList(ids).map((x) => { const o = find(x); return [x, o ? smsView(o) : { error: "Incorrect order ID" }]; }));
    const o = find(id); return o ? smsView(o) : { error: "Incorrect order ID" };
  },
  sms_cancel: ({ id }) => {
    const o = db.sms.find((x) => x.id === Number(id));
    if (!o) return { error: "Incorrect order ID" };
    if (o.status === "received") return { error: "Order already completed" };
    if (o.status !== "waiting") return { error: `Order cannot be cancelled (status: ${o.status})` };
    if (now() - new Date(o.created_at).getTime() < 120000) return { error: "Cancel is available 2 minutes after purchase" };
    o.status = "cancelled"; db.balance = r4(db.balance + o.cost);
    if (!o.refunded) { o.refunded = true; emitRefund("sms", o.id, o.sell, `SMS number cancelled · #${o.id}`); }
    commit();
    return { id: o.id, status: "cancelled" };
  },

  // Email
  email_domains: ({ site }) => (String(site || "").trim() ? emailDomainsFor(site) : { error: "Site is required" }),
  email_buy: ({ site, domain }) => {
    if (!String(site || "").trim()) return { error: "Site is required" };
    const d = emailDomainsFor(site).find((x) => x.domain === domain);
    if (!d) return { error: "Incorrect domain" };
    if (!d.count) return { error: "No emails available" };
    if (Number(d.price) > db.balance) return { error: "Not enough funds on balance" };
    db.balance = r4(db.balance - Number(d.price));
    const t = now();
    const id = ++db.seq.email;
    const user = `${["kofi", "ama", "nb", "mail", "user", "hz"][rint(0, 5)]}${rint(1000, 99999)}`;
    const o = {
      id, site: String(site).trim().toLowerCase(), domain, email: `${user}@${domain}`, cost: Number(d.price), sell: sellPrice(d.price, "email"),
      status: "waiting", code: null, message: null, created_at: iso(t), expires_at: iso(t + 15 * 60000),
      t_resolve: t + rint(15, 25) * 1000, outcome: Math.random() < 0.85 ? "received" : "refunded", refunded: false,
    };
    db.email.push(o); commit();
    return { id, email: o.email, site: o.site, domain, price: Number(d.price).toFixed(2), currency: CURRENCY, status: "waiting", expires_at: o.expires_at };
  },
  email_status: ({ id, ids }) => {
    const find = (x) => db.email.find((o) => o.id === Number(x));
    if (ids != null) return Object.fromEntries(toList(ids).map((x) => { const o = find(x); return [x, o ? emailView(o) : { error: "Incorrect order ID" }]; }));
    const o = find(id); return o ? emailView(o) : { error: "Incorrect order ID" };
  },
  email_cancel: ({ id }) => {
    const o = db.email.find((x) => x.id === Number(id));
    if (!o) return { error: "Incorrect order ID" };
    if (o.status === "received") return { error: "Order already completed" };
    if (o.status !== "waiting") return { error: `Order cannot be cancelled (status: ${o.status})` };
    if (now() - new Date(o.created_at).getTime() < 120000) return { error: "Cancel is available 2 minutes after purchase" };
    o.status = "cancelled"; db.balance = r4(db.balance + o.cost);
    if (!o.refunded) { o.refunded = true; emitRefund("email", o.id, o.sell, `Email inbox cancelled · #${o.id}`); }
    commit();
    return { id: o.id, status: "cancelled" };
  },
};

// ── Transport layer ──────────────────────────────────────────────────────────
const REFRESH_ACTIONS = new Set([
  "add", "status", "statusMany", "refill", "refillStatus", "cancel",
  "sms_buy", "sms_status", "sms_cancel",
  "email_buy", "email_status", "email_cancel",
]);

async function invokeProxy(action, params = {}) {
  try {
    const proxyAction = action === "refillStatus" ? "refill_status" : action;
    const { data, error } = await supabase.functions.invoke("reseller-proxy", {
      body: { action: proxyAction, ...params },
    });
    if (error) {
      let msg = error.message || "Request failed";
      try {
        if (error.context && typeof error.context.json === "function") {
          const body = await error.context.json();
          if (body?.error) msg = String(body.error);
        }
      } catch { /* ignore */ }
      return { error: msg };
    }
    if (data == null) return { error: "Empty response from server" };
    return data;
  } catch (err) {
    return { error: err?.message || "Network error" };
  }
}

/** Single transport point: routes to Supabase Edge Function when configured, else local mock. */
async function call(action, params = {}) {
  if (isSupabaseConfigured && supabase) {
    const result = await invokeProxy(action, params);
    if (REFRESH_ACTIONS.has(action)) {
      await refreshLiveHistory();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("nxb:wallet-refresh"));
      }
    }
    return result;
  }

  await latency();
  tick();
  const h = H[action];
  if (!h) return { error: "Incorrect request" };
  return clone(h(params));
}

const arg = (v, key) => (v && typeof v === "object" && !Array.isArray(v) ? v : { [key]: v });

export const smm = {
  services: () => call("services"),
  add: (params) => call("add", params),
  status: (order) => call("status", { order }),
  statusMany: (orders) => call("statusMany", { orders }),
  refill: (orderOrList) => call("refill", Array.isArray(orderOrList) ? { orders: orderOrList } : { order: orderOrList }),
  refillStatus: (idOrList) => call("refillStatus", Array.isArray(idOrList) ? { refills: idOrList } : { refill: idOrList }),
  cancel: (orders) => call("cancel", { orders: Array.isArray(orders) ? orders : [orders] }),
  balance: () => call("balance"),
};

export const sms = {
  services: (search) => call("sms_services", search ? { search: String(search).trim() } : {}),
  countries: (service) => call("sms_countries", arg(service, "service")),
  buy: (params) => call("sms_buy", params),
  status: (idOrIds) => call("sms_status", Array.isArray(idOrIds) ? { ids: idOrIds } : arg(idOrIds, "id")),
  statusMany: (ids) => call("sms_status", { ids: Array.isArray(ids) ? ids : toList(ids) }),
  cancel: (id) => call("sms_cancel", arg(id, "id")),
};

export const email = {
  domains: (site) => call("email_domains", arg(site, "site")),
  buy: (params) => call("email_buy", params),
  status: (idOrIds) => call("email_status", Array.isArray(idOrIds) ? { ids: idOrIds } : arg(idOrIds, "id")),
  statusMany: (ids) => call("email_status", { ids: Array.isArray(ids) ? ids : toList(ids) }),
  cancel: (id) => call("email_cancel", arg(id, "id")),
};
