/**
 * src/lib/theme.jsx — Dark/Light/System theme engine, custom hex accent generator,
 * workspace preferences, and cross-device Supabase `profiles.preferences` sync.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";
import { setUsdDisplay } from "./format";

export const PREFS_STORAGE_KEY = "nxb.preferences.v1";

export const DEFAULT_PREFS = {
  theme: "light", // "light" | "dark" | "system"
  accent: "volta", // "volta" | "emerald" | "amber" | "coral" | "violet" | "custom"
  customHex: "#0d6b5b",
  sidebarStyle: "night", // "night" | "adaptive"
  sidebarCollapsed: false,
  density: "comfortable", // "comfortable" | "compact"
  radius: "rounded", // "sharp" | "rounded" | "soft"
  fontScale: "md", // "sm" | "md" | "lg"
  reducedMotion: false,
  highContrast: false,
  workspaceMode: "personal", // "personal" | "organization"
  activeAccountId: "personal",
  customAccounts: [], // [{ id, name, type: "personal" | "organization", createdAt }]
  startPage: "/app", // "/app" | "/app/quick-sms" | "/app/growth" | "/app/verify/sms" | "/app/verify/email"
  showUsd: false,
  usdRate: 15.5,
  dashboardWidgets: {
    hero: true,
    quickBuy: true,
    pulseChart: true,
    quickHub: true,
  },
};

export const ACCENT_OPTIONS = [
  { id: "volta", name: "Volta Teal", swatch: "#0d6b5b", desc: "Signature deep teal" },
  { id: "emerald", name: "Emerald", swatch: "#059669", desc: "Fresh vibrant green" },
  { id: "amber", name: "Amber Gold", swatch: "#b56b0f", desc: "Warm golden contrast" },
  { id: "coral", name: "Coral Sunrise", swatch: "#cf4e2a", desc: "Bold warm coral" },
  { id: "violet", name: "Royal Violet", swatch: "#6d28d9", desc: "Rich modern purple" },
];

export const START_PAGE_OPTIONS = [
  { to: "/app", label: "Dashboard (Overview)" },
  { to: "/app/quick-sms", label: "Quick SMS" },
  { to: "/app/growth", label: "SMM Growth — New order" },
  { to: "/app/verify/sms", label: "Foreign SMS Numbers" },
  { to: "/app/verify/email", label: "Disposable Email Codes" },
];

function hexToRgb(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [13, 107, 91];
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbStr(rgb) {
  return `${rgb[0]} ${rgb[1]} ${rgb[2]}`;
}

function rgbToHex(rgb) {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")}`;
}

const CUSTOM_VAR_NAMES = [
  "--nb-brand-50", "--nb-brand-100", "--nb-brand-200", "--nb-brand-300", "--nb-brand-400",
  "--nb-brand-500", "--nb-brand-600", "--nb-brand-700", "--nb-brand-800", "--nb-brand-900",
  "--nb-brand-950", "--nb-hero-bg", "--nb-hero-glow", "--nb-hero-signal", "--nb-hero-pulse",
];

function applyCustomAccentVars(root, hex, isDark) {
  const base = hexToRgb(hex);
  const white = [255, 255, 255];
  const black = [8, 12, 12];
  const ramp = {
    50: isDark ? mixRgb(base, black, 0.84) : mixRgb(base, white, 0.92),
    100: isDark ? mixRgb(base, black, 0.76) : mixRgb(base, white, 0.82),
    200: isDark ? mixRgb(base, black, 0.64) : mixRgb(base, white, 0.65),
    300: mixRgb(base, white, 0.42),
    400: mixRgb(base, white, 0.22),
    500: mixRgb(base, white, 0.08),
    600: base,
    700: isDark ? mixRgb(base, white, 0.48) : mixRgb(base, black, 0.16),
    800: isDark ? mixRgb(base, white, 0.66) : mixRgb(base, black, 0.3),
    900: isDark ? mixRgb(base, white, 0.82) : mixRgb(base, black, 0.48),
    950: mixRgb(base, black, 0.72),
  };
  Object.entries(ramp).forEach(([k, rgb]) => {
    root.style.setProperty(`--nb-brand-${k}`, rgbStr(rgb));
  });
  root.style.setProperty("--nb-hero-bg", rgbStr(mixRgb(base, black, 0.82)));
  root.style.setProperty("--nb-hero-glow", rgbStr(mixRgb(base, white, 0.1)));
  root.style.setProperty("--nb-hero-signal", rgbToHex(mixRgb(base, white, 0.34)));
  root.style.setProperty("--nb-hero-pulse", rgbToHex(mixRgb(base, white, 0.68)));
}

function clearCustomAccentVars(root) {
  CUSTOM_VAR_NAMES.forEach((v) => root.style.removeProperty(v));
}

function mergePrefs(parsed) {
  return {
    ...DEFAULT_PREFS,
    ...(parsed || {}),
    dashboardWidgets: {
      ...DEFAULT_PREFS.dashboardWidgets,
      ...(parsed?.dashboardWidgets || {}),
    },
  };
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return mergePrefs(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFS;
  }
}

function getSystemDark() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyToDocument(prefs, isDark) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
  root.dataset.accent = prefs.accent || "volta";
  root.dataset.density = prefs.density || "comfortable";
  root.dataset.radius = prefs.radius || "rounded";
  root.dataset.fontScale = prefs.fontScale || "md";
  root.dataset.reducedMotion = prefs.reducedMotion ? "true" : "false";
  root.dataset.highContrast = prefs.highContrast ? "true" : "false";

  if (prefs.accent === "custom") {
    applyCustomAccentVars(root, prefs.customHex || "#0d6b5b", isDark);
  } else {
    clearCustomAccentVars(root);
  }
}

const ThemeCtx = createContext(null);

export function ThemeProvider({ children }) {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [systemDark, setSystemDark] = useState(getSystemDark);
  const [syncStatus, setSyncStatus] = useState("local"); // "local" | "synced" | "saving"
  const userIdRef = useRef(null);
  const hydratedFromCloudRef = useRef(false);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // Hydrate preferences from Supabase profiles.preferences when signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let alive = true;

    const loadCloud = async (uid) => {
      if (!uid) {
        userIdRef.current = null;
        hydratedFromCloudRef.current = false;
        setSyncStatus("local");
        return;
      }
      userIdRef.current = uid;
      const { data, error } = await supabase
        .from("profiles")
        .select("preferences")
        .eq("id", uid)
        .maybeSingle();
      if (!alive) return;
      if (!error && data?.preferences && Object.keys(data.preferences).length > 0) {
        hydratedFromCloudRef.current = true;
        setPrefs(mergePrefs(data.preferences));
        setSyncStatus("synced");
      } else if (!error) {
        hydratedFromCloudRef.current = true;
        setSyncStatus("synced");
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (alive && data?.session?.user?.id) loadCloud(data.session.user.id);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id || null;
      setTimeout(() => {
        if (alive) loadCloud(uid);
      }, 0);
    });

    return () => {
      alive = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const resolvedTheme = prefs.theme === "system" ? (systemDark ? "dark" : "light") : prefs.theme;
  const isDark = resolvedTheme === "dark";

  // Keep global USD formatter & DOM attributes in sync
  setUsdDisplay(prefs.showUsd, prefs.usdRate);

  useEffect(() => {
    applyToDocument(prefs, isDark);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch { /* ignore */ }

    // Debounced sync to Supabase profiles.preferences
    if (isSupabaseConfigured && supabase && userIdRef.current && hydratedFromCloudRef.current) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSyncStatus("saving");
      const uid = userIdRef.current;
      saveTimerRef.current = setTimeout(async () => {
        const { error } = await supabase
          .from("profiles")
          .update({ preferences: prefs })
          .eq("id", uid);
        setSyncStatus(error ? "local" : "synced");
      }, 600);
    }
  }, [prefs, isDark]);

  const setPref = useCallback((key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setWidgetVisible = useCallback((widgetKey, visible) => {
    setPrefs((prev) => ({
      ...prev,
      dashboardWidgets: {
        ...prev.dashboardWidgets,
        [widgetKey]: Boolean(visible),
      },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => {
      const currentlyDark = prev.theme === "system" ? getSystemDark() : prev.theme === "dark";
      return { ...prev, theme: currentlyDark ? "light" : "dark" };
    });
  }, []);

  const addAccount = useCallback(({ name, type = "organization" }) => {
    const cleanName = String(name || "").trim();
    if (!cleanName) return null;
    const acc = {
      id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type: type === "personal" ? "personal" : "organization",
      createdAt: new Date().toISOString(),
    };
    setPrefs((prev) => ({
      ...prev,
      customAccounts: [...(prev.customAccounts || []), acc],
      activeAccountId: acc.id,
      workspaceMode: acc.type,
    }));
    return acc;
  }, []);

  const switchAccount = useCallback((id, type = "personal") => {
    setPrefs((prev) => ({
      ...prev,
      activeAccountId: id,
      workspaceMode: type === "organization" ? "organization" : "personal",
    }));
  }, []);

  const removeAccount = useCallback((id) => {
    setPrefs((prev) => {
      const nextList = (prev.customAccounts || []).filter((a) => a.id !== id);
      const switchingAway = prev.activeAccountId === id;
      return {
        ...prev,
        customAccounts: nextList,
        activeAccountId: switchingAway ? "personal" : prev.activeAccountId,
        workspaceMode: switchingAway ? "personal" : prev.workspaceMode,
      };
    });
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
  }, []);

  const value = useMemo(
    () => ({
      ...prefs,
      prefs,
      resolvedTheme,
      isDark,
      syncStatus,
      setPref,
      setWidgetVisible,
      addAccount,
      switchAccount,
      removeAccount,
      toggleTheme,
      resetPrefs,
    }),
    [prefs, resolvedTheme, isDark, syncStatus, setPref, setWidgetVisible, addAccount, switchAccount, removeAccount, toggleTheme, resetPrefs]
  );

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
