import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export const AUTH_INTENT_KEY = "nxb.auth.portal_intent.v1";

export function readAuthIntent() {
  try {
    const raw = sessionStorage.getItem(AUTH_INTENT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthIntent(intent) {
  try {
    if (!intent) sessionStorage.removeItem(AUTH_INTENT_KEY);
    else sessionStorage.setItem(AUTH_INTENT_KEY, JSON.stringify(intent));
  } catch {
    /* ignore */
  }
}

function makeInitials(name, email) {
  const src = (name || email?.split("@")[0] || "NB").trim();
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase() || "NB";
}

function buildLiveUser(authUser, profile) {
  const email = profile?.email || authUser.email || "";
  const fallbackName = email
    ? email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "NexBridge User";
  const full_name =
    profile?.full_name ||
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    fallbackName;
  const org_name = profile?.org_name || authUser.user_metadata?.org_name || "";
  const phone = profile?.phone || authUser.user_metadata?.phone || "";
  const avatar_url = authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || "";
  // Authorization role, account_type, and phone_verified come strictly from public.profiles.
  const role = profile?.role === "admin" ? "admin" : "customer";
  const account_type = profile?.account_type === "organization" ? "organization" : "personal";
  const account_type_locked = Boolean(profile?.account_type_locked);
  const phone_verified = Boolean(profile?.phone_verified);
  const phone_verified_at = profile?.phone_verified_at || null;
  const suspended = Boolean(profile?.suspended);
  const suspended_reason = profile?.suspended_reason || "";
  const initials = makeInitials(full_name, email);

  return {
    id: authUser.id,
    email,
    name: full_name,
    full_name,
    org_name,
    phone,
    avatar_url,
    role,
    account_type,
    account_type_locked,
    phone_verified,
    phone_verified_at,
    suspended,
    suspended_reason,
    initials,
  };
}

function checkPortalMismatch(profile, portal) {
  if (!portal || (portal !== "personal" && portal !== "organization")) return null;
  // Admin accounts can sign in through ANY portal (Personal, Organization, or Admin).
  if (profile?.role === "admin") return null;
  if (!profile?.account_type_locked) return null;
  if (profile.account_type !== portal) {
    const registeredLabel = profile.account_type === "organization" ? "Organization Account" : "Personal Account";
    const correctPortal = profile.account_type === "organization" ? "Organization Login" : "Personal Login";
    return `This email is registered as a ${registeredLabel}. Existing accounts cannot sign in across portals — please use ${correctPortal}.`;
  }
  return null;
}

async function fetchProfile(userId) {
  if (!supabase || !userId) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session?.user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("role, org_name, full_name, email, phone, account_type, account_type_locked, phone_verified, phone_verified_at, suspended, suspended_reason")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("Failed to load user profile:", error.message);
    return null;
  }
  return data;
}

function parseOAuthCallbackState() {
  if (typeof window === "undefined") {
    return { hasCallbackParams: false, oauthError: null };
  }
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const rawErrorDesc = searchParams.get("error_description") || hashParams.get("error_description");
  const rawError = searchParams.get("error") || hashParams.get("error");
  const oauthError = rawErrorDesc
    ? rawErrorDesc.replace(/\+/g, " ")
    : rawError
      ? `Sign-in failed (${rawError.replace(/_/g, " ")}). Please try again.`
      : null;

  const hasCallbackParams =
    !oauthError &&
    Boolean(
      searchParams.get("code") ||
        searchParams.get("access_token") ||
        hashParams.get("access_token") ||
        hashParams.get("refresh_token") ||
        hashParams.get("code")
    );

  return { hasCallbackParams, oauthError };
}

function clearOAuthParamsFromUrl() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  let changed = false;

  for (const key of ["code", "state", "error", "error_code", "error_description", "access_token", "refresh_token"]) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }

  if (url.hash) {
    const hashParams = new URLSearchParams(url.hash.slice(1));
    if (
      hashParams.has("access_token") ||
      hashParams.has("refresh_token") ||
      hashParams.has("error") ||
      hashParams.has("error_description") ||
      hashParams.has("code")
    ) {
      url.hash = "";
      changed = true;
    }
  }

  if (changed) {
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState(() => parseOAuthCallbackState().oauthError);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Hydrate and subscribe to Supabase Auth when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let alive = true;
    const { hasCallbackParams, oauthError } = parseOAuthCallbackState();
    let awaitingOAuth = hasCallbackParams;
    let oauthTimeoutId = null;

    if (oauthError) {
      saveAuthIntent(null);
      setAuthError(oauthError);
      clearOAuthParamsFromUrl();
    }

    const cancelOAuthTimer = () => {
      if (oauthTimeoutId !== null) {
        window.clearTimeout(oauthTimeoutId);
        oauthTimeoutId = null;
      }
    };

    const hydrate = async (authUser) => {
      if (!authUser) {
        if (awaitingOAuth) return;
        if (alive) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      awaitingOAuth = false;
      cancelOAuthTimer();
      clearOAuthParamsFromUrl();
      const profile = await fetchProfile(authUser.id);
      const intent = readAuthIntent();

      // Enforce strict portal isolation on Google OAuth callback
      if (intent?.portal) {
        const mismatch = checkPortalMismatch(profile, intent.portal);
        if (mismatch) {
          saveAuthIntent(null);
          await supabase.auth.signOut();
          if (alive) {
            setUser(null);
            setAuthError(mismatch);
            setLoading(false);
          }
          return;
        }
        // Clear intent once profile is already locked (or admin); keep it for fresh OAuth signups going to /verify-phone
        if (profile?.role === "admin" || profile?.account_type_locked) {
          saveAuthIntent(null);
        }
      }

      if (alive) {
        setAuthError(null);
        setUser(buildLiveUser(authUser, profile));
        setLoading(false);
      }
    };

    if (awaitingOAuth) {
      oauthTimeoutId = window.setTimeout(async () => {
        if (!alive || !awaitingOAuth) return;
        awaitingOAuth = false;
        try {
          const { data } = await supabase.auth.getSession();
          if (data?.session?.user) {
            await hydrate(data.session.user);
            return;
          }
        } catch {
          // Fall through to surface timeout error
        }
        if (alive) {
          clearOAuthParamsFromUrl();
          saveAuthIntent(null);
          setUser(null);
          setAuthError("Google sign-in could not be completed. Please try again.");
          setLoading(false);
        }
      }, 8000);
    }

    supabase.auth
      .getSession()
      .then(({ data }) => hydrate(data?.session?.user || null))
      .catch(() => {
        if (alive && !awaitingOAuth) {
          setUser(null);
          setLoading(false);
        }
      });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Defer profile fetch outside the auth callback to avoid lock contention
      const authUser = session?.user || null;
      if (!authUser) {
        if (event === "INITIAL_SESSION" && awaitingOAuth) {
          return;
        }
        awaitingOAuth = false;
        cancelOAuthTimer();
        if (alive) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      setTimeout(() => {
        hydrate(authUser);
      }, 0);
    });

    return () => {
      alive = false;
      cancelOAuthTimer();
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const refreshUser = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data } = await supabase.auth.getSession();
    const authUser = data?.session?.user;
    if (!authUser) {
      setUser(null);
      return null;
    }
    const profile = await fetchProfile(authUser.id);
    const nextUser = buildLiveUser(authUser, profile);
    setUser(nextUser);
    return nextUser;
  }, []);

  const login = useCallback(async ({ email, password, portal }) => {
    if (!isSupabaseConfigured || !supabase) {
      return { user: null, error: "Authentication service is not configured." };
    }
    saveAuthIntent(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || "").trim(),
      password: String(password || ""),
    });
    if (error) return { user: null, error: error.message };
    const authUser = data?.user || data?.session?.user;
    if (!authUser) return { user: null, error: "Unable to sign in. Please try again." };

    const profile = await fetchProfile(authUser.id);
    const mismatch = checkPortalMismatch(profile, portal);
    if (mismatch) {
      await supabase.auth.signOut();
      setUser(null);
      setLoading(false);
      return { user: null, error: mismatch };
    }

    const nextUser = buildLiveUser(authUser, profile);
    setUser(nextUser);
    setLoading(false);
    return { user: nextUser, error: null };
  }, []);

  const register = useCallback(async ({ email, password, full_name, org_name, phone, account_type = "personal" }) => {
    if (!isSupabaseConfigured || !supabase) {
      return { user: null, error: "Authentication service is not configured.", needsConfirmation: false };
    }
    saveAuthIntent(null);
    const cleanEmail = String(email || "").trim();
    const cleanType = account_type === "organization" ? "organization" : "personal";
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: String(password || ""),
      options: {
        data: {
          full_name: String(full_name || "").trim(),
          org_name: cleanType === "organization" ? String(org_name || "").trim() : "",
          phone: String(phone || "").trim(),
          account_type: cleanType,
        },
      },
    });
    if (error) return { user: null, error: error.message, needsConfirmation: false };

    // Supabase returns an empty identities array if an account with this email already exists
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        user: null,
        error: "An account with this email already exists. Existing accounts cannot re-register — please sign in using its registered portal.",
        needsConfirmation: false,
      };
    }

    if (!data?.session) {
      return { user: null, error: null, needsConfirmation: true };
    }
    const authUser = data.user || data.session.user;
    const profile = await fetchProfile(authUser.id);
    const nextUser = buildLiveUser(authUser, profile);
    setUser(nextUser);
    setLoading(false);
    return { user: nextUser, error: null, needsConfirmation: false };
  }, []);

  const loginWithGoogle = useCallback(async ({ portal = "personal", flow = "login", org_name = "" } = {}) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Authentication service is not configured." };
    }
    setAuthError(null);
    saveAuthIntent({
      portal: portal === "organization" ? "organization" : "personal",
      flow,
      org_name: String(org_name || "").trim(),
    });
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/app`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        saveAuthIntent(null);
        return { error: error.message };
      }
      return { error: null };
    } catch (err) {
      saveAuthIntent(null);
      return { error: err?.message || "Unable to start Google sign-in. Please try again." };
    }
  }, []);

  const sendPhoneOtp = useCallback(async (phone) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Verification service is not configured." };
    }
    const { data, error } = await supabase.functions.invoke("phone-otp", {
      body: { action: "send", phone },
    });
    if (error) return { error: error.message || "Failed to send verification code." };
    return data || { error: "Empty response from verification service." };
  }, []);

  const verifyPhoneOtp = useCallback(async ({ phone, code, account_type, org_name }) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Verification service is not configured." };
    }
    const { data, error } = await supabase.functions.invoke("phone-otp", {
      body: { action: "verify", phone, code, account_type, org_name },
    });
    if (error) return { error: error.message || "Failed to verify code." };
    if (data?.error) return data;
    saveAuthIntent(null);
    await refreshUser();
    return data || { ok: true };
  }, [refreshUser]);

  const updateProfile = useCallback(async (patch = {}) => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      return { user: null, error: "Not signed in." };
    }
    const allowed = {};
    if (patch.full_name !== undefined) allowed.full_name = String(patch.full_name).trim();
    if (patch.org_name !== undefined) allowed.org_name = String(patch.org_name).trim();
    if (patch.phone !== undefined) allowed.phone = String(patch.phone).trim();

    const { error } = await supabase.from("profiles").update(allowed).eq("id", user.id);
    if (error) return { user: null, error: error.message };

    let updatedUser = null;
    setUser((prev) => {
      if (!prev) return prev;
      const nextFull = allowed.full_name !== undefined ? allowed.full_name : prev.full_name;
      updatedUser = {
        ...prev,
        ...allowed,
        name: nextFull || prev.name,
        full_name: nextFull,
        initials: makeInitials(nextFull || prev.name, prev.email),
      };
      return updatedUser;
    });
    return { user: updatedUser, error: null };
  }, [user?.id]);

  const logout = useCallback(async () => {
    saveAuthIntent(null);
    try { sessionStorage.removeItem("nxb.admin.customer_view"); } catch { /* ignore */ }
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }, []);

  return (
    <AuthCtx.Provider
      value={{
        user,
        loading,
        authError,
        clearAuthError,
        login,
        loginWithGoogle,
        register,
        refreshUser,
        sendPhoneOtp,
        verifyPhoneOtp,
        updateProfile,
        logout,
        isLive: isSupabaseConfigured,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}
