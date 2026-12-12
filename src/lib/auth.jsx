import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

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
  // Authorization role comes strictly from the profiles table, never user_metadata.
  const role = profile?.role === "admin" ? "admin" : "customer";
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
    initials,
  };
}

async function fetchProfile(userId) {
  if (!supabase || !userId) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("role, org_name, full_name, email, phone")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("Failed to load user profile:", error.message);
    return null;
  }
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  // Hydrate and subscribe to Supabase Auth when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let alive = true;

    const hydrate = async (authUser) => {
      if (!authUser) {
        if (alive) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      const profile = await fetchProfile(authUser.id);
      if (alive) {
        setUser(buildLiveUser(authUser, profile));
        setLoading(false);
      }
    };

    supabase.auth
      .getSession()
      .then(({ data }) => hydrate(data?.session?.user || null))
      .catch(() => {
        if (alive) {
          setUser(null);
          setLoading(false);
        }
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer profile fetch outside the auth callback to avoid lock contention
      const authUser = session?.user || null;
      if (!authUser) {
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
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    if (!isSupabaseConfigured || !supabase) {
      return { user: null, error: "Authentication service is not configured." };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || "").trim(),
      password: String(password || ""),
    });
    if (error) return { user: null, error: error.message };
    const authUser = data?.user || data?.session?.user;
    if (!authUser) return { user: null, error: "Unable to sign in. Please try again." };
    const profile = await fetchProfile(authUser.id);
    const nextUser = buildLiveUser(authUser, profile);
    setUser(nextUser);
    setLoading(false);
    return { user: nextUser, error: null };
  }, []);

  const register = useCallback(async ({ email, password, full_name, org_name, phone }) => {
    if (!isSupabaseConfigured || !supabase) {
      return { user: null, error: "Authentication service is not configured.", needsConfirmation: false };
    }
    const cleanEmail = String(email || "").trim();
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: String(password || ""),
      options: {
        data: {
          full_name: String(full_name || "").trim(),
          org_name: String(org_name || "").trim(),
          phone: String(phone || "").trim(),
        },
      },
    });
    if (error) return { user: null, error: error.message, needsConfirmation: false };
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

  const loginWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Authentication service is not configured." };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/app`,
      },
    });
    if (error) return { error: error.message };
    return { error: null };
  }, []);

  const logout = useCallback(async () => {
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
        login,
        loginWithGoogle,
        register,
        logout,
        isLive: isSupabaseConfigured,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}
