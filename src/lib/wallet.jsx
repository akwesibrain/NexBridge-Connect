/**
 * src/lib/wallet.jsx — GHS cash wallet (separate from SMS credits).
 *
 * When Supabase is configured (`isSupabaseConfigured`), loads `wallets` and
 * `wallet_ledger` from Postgres for the authenticated user, listens for the
 * `nxb:wallet-refresh` window event (dispatched by provider.js after server-side
 * Edge Function debits/refunds), and routes top-ups to `supabase.rpc('wallet_topup')`.
 *
 * When Supabase is not configured, falls back to localStorage (`nxb.wallet.v1`).
 *
 * useWallet() → {
 *   cash: number,                         // current GHS balance (2 dp)
 *   ledger: [{ id, type: "debit" | "credit", amount, memo, balance, date }],
 *   debit(amount, memo)  → boolean,       // live: optimistic balance check; mock: mutates state
 *   credit(amount, memo) → Promise<boolean> | boolean, // live top-ups call wallet_topup RPC
 *   refresh()            → Promise<void>, // reloads wallet + ledger from Supabase
 *   loading: boolean,
 * }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onRefund } from "../services/provider";
import { supabase, isSupabaseConfigured } from "./supabase";
import { useAuth } from "./auth.jsx";

const KEY = "nxb.wallet.v1";
const r2 = (n) => Math.round(Number(n) * 100) / 100;

let lastWalletError = null;
export function getLastWalletError() {
  return lastWalletError;
}

function loadMock() {
  return { cash: 0, ledger: [] };
}

function extractTopUpMethod(memo = "") {
  const parts = String(memo).split("·");
  const candidate = parts.length > 1 ? parts.slice(1).join("·").trim() : "";
  return candidate || "Mobile Money";
}

const WalletCtx = createContext(null);

export function WalletProvider({ children }) {
  const auth = useAuth();
  const userId = auth?.user?.id || null;

  const [state, setState] = useState(() => (isSupabaseConfigured ? { cash: 0, ledger: [] } : loadMock()));
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const ref = useRef(state);
  ref.current = state;

  // Persist mock wallet state only when running without Supabase
  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch { /* ignore */ }
  }, [state]);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    if (!userId) {
      const empty = { cash: 0, ledger: [] };
      ref.current = empty;
      setState(empty);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session?.user) {
        const empty = { cash: 0, ledger: [] };
        ref.current = empty;
        setState(empty);
        return;
      }
      const [walletRes, ledgerRes] = await Promise.all([
        supabase.from("wallets").select("cash_balance").eq("user_id", userId).maybeSingle(),
        supabase
          .from("wallet_ledger")
          .select("id, type, amount, memo, balance_after, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(500),
      ]);

      if (walletRes.error) console.error("Failed to load wallet:", walletRes.error.message);
      if (ledgerRes.error) console.error("Failed to load wallet ledger:", ledgerRes.error.message);

      const cash = r2(walletRes.data?.cash_balance ?? 0);
      const ledger = (ledgerRes.data || []).map((row) => ({
        id: row.id,
        type: row.type,
        amount: r2(row.amount),
        memo: row.memo || (row.type === "debit" ? "Debit" : "Credit"),
        balance: r2(row.balance_after),
        date: row.created_at,
      }));
      const next = { cash, ledger };
      ref.current = next;
      setState(next);
    } catch (err) {
      console.error("Wallet refresh error:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Initial load & reload on auth user change
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    refresh();
  }, [refresh]);

  // Listen for provider.js server-side wallet mutation events + Supabase Realtime
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    const handler = () => {
      refresh();
    };
    window.addEventListener("nxb:wallet-refresh", handler);

    let channel = null;
    if (supabase && userId) {
      channel = supabase
        .channel(`wallet-live-${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "wallets", filter: `user_id=eq.${userId}` },
          () => refresh()
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "wallet_ledger", filter: `user_id=eq.${userId}` },
          () => refresh()
        )
        .subscribe();
    }

    return () => {
      window.removeEventListener("nxb:wallet-refresh", handler);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [refresh, userId]);

  const applyMock = useCallback((type, amount, memo) => {
    const amt = r2(amount);
    const cur = ref.current;
    if (!(amt > 0)) return false;
    if (type === "debit" && amt > cur.cash + 1e-9) return false;
    const cash = r2(type === "debit" ? cur.cash - amt : cur.cash + amt);
    const entry = {
      id: `w${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
      type,
      amount: amt,
      memo: memo || (type === "debit" ? "Debit" : "Credit"),
      balance: cash,
      date: new Date().toISOString(),
    };
    const next = { cash, ledger: [entry, ...cur.ledger].slice(0, 500) };
    ref.current = next; // allow consecutive calls in the same tick
    setState(next);
    return true;
  }, []);

  const debit = useCallback(
    (amount, memo) => {
      const amt = r2(amount);
      if (!(amt > 0)) return false;
      if (isSupabaseConfigured) {
        // Optimistic balance check only; the Edge Function performs the authoritative
        // atomic debit in Postgres and triggers `nxb:wallet-refresh`.
        return amt <= ref.current.cash + 1e-9;
      }
      return applyMock("debit", amt, memo);
    },
    [applyMock]
  );

  const credit = useCallback(
    async (amount, memo) => {
      lastWalletError = null;
      const amt = r2(amount);
      if (!(amt > 0)) {
        lastWalletError = "Enter a valid amount greater than 0.";
        return false;
      }
      if (isSupabaseConfigured && supabase) {
        // Only top-up calls invoke wallet_topup; order reversals in live mode are
        // already handled authoritatively by the Edge Function so we just refresh.
        const isTopUp = /^cash top-up/i.test(String(memo || "").trim());
        if (!isTopUp) {
          await refresh();
          return true;
        }
        const p_method = extractTopUpMethod(memo);
        const { error } = await supabase.rpc("wallet_topup", {
          p_amount: amt,
          p_method,
        });
        if (error) {
          lastWalletError = error.message || "Top-up failed. Please try again.";
          console.error("wallet_topup RPC failed:", error.message);
          return false;
        }
        await refresh();
        return true;
      }
      return applyMock("credit", amt, memo);
    },
    [applyMock, refresh]
  );

  useEffect(
    () =>
      onRefund((ev) => {
        if (isSupabaseConfigured) refresh();
        else applyMock("credit", ev.amount, ev.memo);
      }),
    [applyMock, refresh]
  );

  const value = useMemo(
    () => ({
      cash: state.cash,
      ledger: state.ledger,
      debit,
      credit,
      refresh,
      loading,
    }),
    [state, debit, credit, refresh, loading]
  );
  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletCtx);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>");
  return ctx;
}
