import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";

export const DEFAULT_ADMIN_PERMISSIONS = [
  { id: "customers.manage", group: "Customers", label: "View and edit customers" },
  { id: "customers.suspend", group: "Customers", label: "Suspend or reactivate customers" },
  { id: "customers.impersonate", group: "Customers", label: "View the app as a customer" },
  { id: "credits.adjust", group: "Money", label: "Adjust GHS wallet balances" },
  { id: "pricing.edit", group: "Money", label: "Change SMS & reseller pricing" },
  { id: "transactions.refund", group: "Money", label: "Review & refund transactions" },
  { id: "senders.review", group: "Trust and safety", label: "Approve or reject sender IDs" },
  { id: "compliance.review", group: "Trust and safety", label: "Manage blocked phrases & numbers" },
  { id: "routing.manage", group: "Platform", label: "Control gateway routes & switches" },
  { id: "platform.pause", group: "Platform", label: "Emergency pause all sending" },
  { id: "config.edit", group: "Platform", label: "Change master system settings" },
  { id: "admins.manage", group: "Platform", label: "Manage admins and roles" },
];

export const DEFAULT_ADMIN_ROLES = [
  { id: "super", name: "Super Admin", description: "Everything, including other admins", permissions: DEFAULT_ADMIN_PERMISSIONS.map((p) => p.id) },
  { id: "support", name: "Support Lead", description: "Customer accounts and sender IDs", permissions: ["customers.manage", "customers.impersonate", "credits.adjust", "senders.review"] },
  { id: "billing", name: "Billing Admin", description: "Money, pricing and refunds", permissions: ["customers.manage", "credits.adjust", "pricing.edit", "transactions.refund"] },
  { id: "compliance", name: "Compliance", description: "Content review and enforcement", permissions: ["customers.manage", "customers.suspend", "senders.review", "compliance.review", "platform.pause"] },
];

export const DEFAULT_SYSTEM_CONFIG = {
  branding: {
    brand_name: "NexBridge Connect",
    support_email: "support@nexbridge.tech",
    support_whatsapp: "233000000000",
  },
  maintenance: {
    enabled: false,
    title: "Scheduled platform maintenance",
    message:
      "NexBridge Connect is undergoing a brief upgrade. Your wallet balance and pending orders are safe — please check back shortly.",
    paused_since: null,
    paused_by: "",
  },
  announcement: {
    enabled: false,
    title: "",
    tone: "info", // "info" | "promo" | "warning" | "success"
    message: "",
    cta_label: "",
    cta_url: "",
    audience: "all", // "all" | "personal" | "organization"
    published_at: null,
  },
  announcement_history: [],
  modules: {
    digital_store: true,
    smm_growth: true,
    refills: true,
    sms_numbers: true,
    email_codes: true,
    quick_sms: true,
    bulk_sms: true,
    rewards: true,
    api_v2: true,
  },
  auth: {
    allow_personal_signup: true,
    allow_org_signup: true,
    allow_google_oauth: true,
    require_phone_otp: true,
    otp_sender_id: "NexBridge",
    otp_cooldown_seconds: 60,
    otp_max_per_hour: 5,
  },
  commerce: {
    digital_store_markup: 25,
    min_topup_ghs: 10,
    welcome_bonus_ghs: 0,
    low_txtconnect_units: 100,
  },
  sms_policy: {
    default_sender_id: "NexBridge",
    auto_approve_senders: true,
    max_bulk_recipients: 500,
    blocked_senders: ["BANK", "MOMO", "MTNMOMO", "ADMIN", "POLICE"],
  },
  compliance: {
    blocked_phrases: ["lottery", "jackpot", "verify your pin", "free money"],
    blocked_numbers: [],
  },
  security: {
    idle_timeout_mins: 30,
    min_password_length: 8,
    enforce_ip_allowlist: false,
    allowed_ip_ranges: [],
  },
  roles: DEFAULT_ADMIN_ROLES,
  global_markup: 25,
  sms_rate_ghs: 0.04,
  auto_sync: true,
  sync_every_mins: 60,
  low_balance_threshold: 500,
  updated_at: null,
};

export function mergeSystemConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    branding: { ...DEFAULT_SYSTEM_CONFIG.branding, ...(src.branding || {}) },
    maintenance: { ...DEFAULT_SYSTEM_CONFIG.maintenance, ...(src.maintenance || {}) },
    announcement: { ...DEFAULT_SYSTEM_CONFIG.announcement, ...(src.announcement || {}) },
    announcement_history: Array.isArray(src.announcement_history) ? src.announcement_history : [],
    modules: { ...DEFAULT_SYSTEM_CONFIG.modules, ...(src.modules || {}) },
    auth: { ...DEFAULT_SYSTEM_CONFIG.auth, ...(src.auth || {}) },
    commerce: { ...DEFAULT_SYSTEM_CONFIG.commerce, ...(src.commerce || {}) },
    sms_policy: {
      ...DEFAULT_SYSTEM_CONFIG.sms_policy,
      ...(src.sms_policy || {}),
      blocked_senders: Array.isArray(src.sms_policy?.blocked_senders)
        ? src.sms_policy.blocked_senders
        : DEFAULT_SYSTEM_CONFIG.sms_policy.blocked_senders,
    },
    compliance: {
      blocked_phrases: Array.isArray(src.compliance?.blocked_phrases)
        ? src.compliance.blocked_phrases
        : DEFAULT_SYSTEM_CONFIG.compliance.blocked_phrases,
      blocked_numbers: Array.isArray(src.compliance?.blocked_numbers)
        ? src.compliance.blocked_numbers
        : DEFAULT_SYSTEM_CONFIG.compliance.blocked_numbers,
    },
    security: {
      ...DEFAULT_SYSTEM_CONFIG.security,
      ...(src.security || {}),
      allowed_ip_ranges: Array.isArray(src.security?.allowed_ip_ranges)
        ? src.security.allowed_ip_ranges
        : [],
    },
    roles: Array.isArray(src.roles) && src.roles.length > 0 ? src.roles : DEFAULT_ADMIN_ROLES,
    global_markup: Number(src.global_markup ?? DEFAULT_SYSTEM_CONFIG.global_markup),
    sms_rate_ghs: Number(src.sms_rate_ghs ?? DEFAULT_SYSTEM_CONFIG.sms_rate_ghs),
    auto_sync: Boolean(src.auto_sync ?? DEFAULT_SYSTEM_CONFIG.auto_sync),
    sync_every_mins: Number(src.sync_every_mins ?? DEFAULT_SYSTEM_CONFIG.sync_every_mins),
    low_balance_threshold: Number(src.low_balance_threshold ?? DEFAULT_SYSTEM_CONFIG.low_balance_threshold),
    updated_at: src.updated_at || null,
  };
}

const IMPERSONATION_KEY = "nxb.admin.impersonation.v1";

function readImpersonation() {
  try {
    const raw = sessionStorage.getItem(IMPERSONATION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const SystemConfigCtx = createContext({
  config: DEFAULT_SYSTEM_CONFIG,
  loading: false,
  impersonation: null,
  refreshConfig: async () => DEFAULT_SYSTEM_CONFIG,
  saveSystemConfig: async () => ({ error: "Not initialized" }),
  pauseAllSending: async () => ({ error: "Not initialized" }),
  resumeAllSending: async () => ({ error: "Not initialized" }),
  startImpersonation: () => {},
  endImpersonation: () => {},
  logAdminAction: async () => {},
});

export const useSystemConfig = () => useContext(SystemConfigCtx);

export function SystemConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULT_SYSTEM_CONFIG);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [impersonation, setImpersonation] = useState(readImpersonation);

  const refreshConfig = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return DEFAULT_SYSTEM_CONFIG;
    }
    try {
      const { data, error } = await supabase.rpc("get_public_system_config");
      if (!error && data) {
        const merged = mergeSystemConfig(data);
        setConfig(merged);
        return merged;
      }
    } catch {
      /* fallback to defaults */
    } finally {
      setLoading(false);
    }
    return config;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    refreshConfig();
    const onFocus = () => {
      refreshConfig();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshConfig]);

  const logAdminAction = useCallback(async (action, target = "", metadata = {}) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.rpc("admin_log_action", {
        p_action: action,
        p_target: String(target || ""),
        p_metadata: metadata,
      });
    } catch { /* non-blocking */ }
  }, []);

  const saveSystemConfig = useCallback(async (nextConfig) => {
    const mergedDraft = mergeSystemConfig(nextConfig);
    if (!isSupabaseConfigured || !supabase) {
      setConfig(mergedDraft);
      return { ok: true, config: mergedDraft };
    }
    const payload = {
      branding: mergedDraft.branding,
      maintenance: mergedDraft.maintenance,
      announcement: mergedDraft.announcement,
      announcement_history: mergedDraft.announcement_history,
      modules: mergedDraft.modules,
      auth: mergedDraft.auth,
      commerce: mergedDraft.commerce,
      sms_policy: mergedDraft.sms_policy,
      compliance: mergedDraft.compliance,
      security: mergedDraft.security,
      roles: mergedDraft.roles,
    };
    const { data, error } = await supabase.rpc("admin_update_system_config", {
      p_system_config: payload,
      p_global_markup: Number(mergedDraft.global_markup),
      p_sms_rate_ghs: Number(mergedDraft.sms_rate_ghs),
      p_auto_sync: Boolean(mergedDraft.auto_sync),
      p_sync_every_mins: Number(mergedDraft.sync_every_mins),
      p_low_balance_threshold: Number(mergedDraft.low_balance_threshold),
    });
    if (error) return { error: error.message || "Failed to save system settings" };
    const merged = mergeSystemConfig(data || mergedDraft);
    setConfig(merged);
    return { ok: true, config: merged };
  }, []);

  const pauseAllSending = useCallback(async (reason = "") => {
    const next = {
      ...config,
      maintenance: {
        ...config.maintenance,
        enabled: true,
        title: "All sending paused",
        message: reason.trim() || "Sending and orders are temporarily paused by an administrator. Please check back shortly.",
        paused_since: new Date().toISOString(),
      },
    };
    const res = await saveSystemConfig(next);
    if (!res?.error) {
      logAdminAction("Paused all sending", reason.trim() || "Platform");
    }
    return res;
  }, [config, saveSystemConfig, logAdminAction]);

  const resumeAllSending = useCallback(async () => {
    const next = {
      ...config,
      maintenance: {
        ...config.maintenance,
        enabled: false,
        paused_since: null,
      },
    };
    const res = await saveSystemConfig(next);
    if (!res?.error) {
      logAdminAction("Resumed all sending", "Platform");
    }
    return res;
  }, [config, saveSystemConfig, logAdminAction]);

  const startImpersonation = useCallback((customer) => {
    const info = {
      customerId: customer.id,
      customerName: customer.org || customer.email || "Customer",
      customerEmail: customer.email || "",
      accountType: customer.accountType === "organization" ? "organization" : "personal",
      cash: Number(customer.cash || 0),
      since: new Date().toISOString(),
    };
    try {
      sessionStorage.setItem(IMPERSONATION_KEY, JSON.stringify(info));
      sessionStorage.setItem("nxb.admin.customer_view", "1");
      sessionStorage.setItem("nxb.admin.preview_mode", info.accountType);
    } catch { /* ignore */ }
    setImpersonation(info);
    logAdminAction("Started viewing as customer", `${info.customerName} (${info.customerEmail})`, { user_id: info.customerId });
  }, [logAdminAction]);

  const endImpersonation = useCallback(() => {
    const prev = impersonation;
    try {
      sessionStorage.removeItem(IMPERSONATION_KEY);
      sessionStorage.removeItem("nxb.admin.customer_view");
    } catch { /* ignore */ }
    setImpersonation(null);
    if (prev) {
      logAdminAction("Stopped viewing as customer", prev.customerName, { user_id: prev.customerId });
    }
  }, [impersonation, logAdminAction]);

  return (
    <SystemConfigCtx.Provider
      value={{
        config,
        loading,
        impersonation,
        refreshConfig,
        saveSystemConfig,
        pauseAllSending,
        resumeAllSending,
        startImpersonation,
        endImpersonation,
        logAdminAction,
      }}
    >
      {children}
    </SystemConfigCtx.Provider>
  );
}
