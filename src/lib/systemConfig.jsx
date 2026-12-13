import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";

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
  },
  announcement: {
    enabled: false,
    tone: "info", // "info" | "promo" | "warning"
    message: "",
    cta_label: "",
    cta_url: "",
    audience: "all", // "all" | "personal" | "organization"
  },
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
    global_markup: Number(src.global_markup ?? DEFAULT_SYSTEM_CONFIG.global_markup),
    sms_rate_ghs: Number(src.sms_rate_ghs ?? DEFAULT_SYSTEM_CONFIG.sms_rate_ghs),
    auto_sync: Boolean(src.auto_sync ?? DEFAULT_SYSTEM_CONFIG.auto_sync),
    sync_every_mins: Number(src.sync_every_mins ?? DEFAULT_SYSTEM_CONFIG.sync_every_mins),
    low_balance_threshold: Number(src.low_balance_threshold ?? DEFAULT_SYSTEM_CONFIG.low_balance_threshold),
    updated_at: src.updated_at || null,
  };
}

const SystemConfigCtx = createContext({
  config: DEFAULT_SYSTEM_CONFIG,
  loading: false,
  refreshConfig: async () => DEFAULT_SYSTEM_CONFIG,
  saveSystemConfig: async () => ({ error: "Not initialized" }),
});

export const useSystemConfig = () => useContext(SystemConfigCtx);

export function SystemConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULT_SYSTEM_CONFIG);
  const [loading, setLoading] = useState(isSupabaseConfigured);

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

  const saveSystemConfig = useCallback(async (nextConfig) => {
    if (!isSupabaseConfigured || !supabase) {
      const merged = mergeSystemConfig(nextConfig);
      setConfig(merged);
      return { ok: true, config: merged };
    }
    const payload = {
      branding: nextConfig.branding,
      maintenance: nextConfig.maintenance,
      announcement: nextConfig.announcement,
      modules: nextConfig.modules,
      auth: nextConfig.auth,
      commerce: nextConfig.commerce,
      sms_policy: nextConfig.sms_policy,
    };
    const { data, error } = await supabase.rpc("admin_update_system_config", {
      p_system_config: payload,
      p_global_markup: Number(nextConfig.global_markup),
      p_sms_rate_ghs: Number(nextConfig.sms_rate_ghs),
      p_auto_sync: Boolean(nextConfig.auto_sync),
      p_sync_every_mins: Number(nextConfig.sync_every_mins),
      p_low_balance_threshold: Number(nextConfig.low_balance_threshold),
    });
    if (error) return { error: error.message || "Failed to save system settings" };
    const merged = mergeSystemConfig(data || nextConfig);
    setConfig(merged);
    return { ok: true, config: merged };
  }, []);

  return (
    <SystemConfigCtx.Provider value={{ config, loading, refreshConfig, saveSystemConfig }}>
      {children}
    </SystemConfigCtx.Provider>
  );
}
