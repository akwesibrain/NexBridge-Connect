// Supabase Edge Function: phone-otp
// Sends and verifies 6-digit SMS OTP codes via TxtConnect (server-side TXTCONNECT_API_KEY)
// for mandatory phone verification across Email/Password and Google OAuth signups.
// Locks immutable account_type on first verification for fresh OAuth signups and enforces
// unique verified phone numbers across all accounts.

import { corsHeaders, jsonResponse, getAdminClient, getUserFromRequest } from "../_shared/supabase.ts";

const DEFAULT_TXTCONNECT_URL = "https://api.txtconnect.net/dev/api/sms";
const COOLDOWN_SECONDS = 60;
const MAX_PER_HOUR = 5;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function normalizePhone(raw: unknown): string {
  const cleaned = String(raw ?? "").replace(/[\s\-().]/g, "").trim();
  if (!cleaned) return "";
  if (cleaned.startsWith("+")) return cleaned.slice(1).replace(/\D/g, "");
  const digits = cleaned.replace(/\D/g, "");
  // Convert local 10-digit Ghana numbers (0XXXXXXXXX) to 233XXXXXXXXX
  if (digits.length === 10 && digits.startsWith("0")) {
    return `233${digits.slice(1)}`;
  }
  return digits;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

async function sendTxtConnectOtp(to: string, code: string, senderName?: string): Promise<{ ok: boolean; error?: string }> {
  const apiKey = Deno.env.get("TXTCONNECT_API_KEY") || "";
  const baseUrl = (Deno.env.get("TXTCONNECT_BASE_URL") || DEFAULT_TXTCONNECT_URL).replace(/\/+$/, "");
  if (!apiKey) {
    return { ok: false, error: "SMS verification gateway is not configured." };
  }
  const sender = (senderName || Deno.env.get("TXTCONNECT_OTP_SENDER") || "NexBridge").trim().slice(0, 11) || "NexBridge";
  const res = await fetch(`${baseUrl}/send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to,
      from: sender,
      unicode: "regular",
      sms: `Your NexBridge verification code is ${code}. Expires in 10 minutes. Never share this code.`,
    }),
  });

  // deno-lint-ignore no-explicit-any
  let data: any = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  const inner = data?.data || {};
  const hasErr = !res.ok || inner?.in_error === true || Boolean(data?.error);
  if (hasErr) {
    return {
      ok: false,
      error: String(data?.error || inner?.reason || data?.msg || `SMS gateway error (HTTP ${res.status})`),
    };
  }
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const admin = getAdminClient();
    const auth = await getUserFromRequest(req, admin);
    if (!auth) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const payload = await req.json().catch(() => ({}));
    const action = String(payload.action || "").trim();

    // Load dynamic OTP & welcome bonus settings from reseller_settings.system_config
    const { data: settingsRow } = await admin
      .from("reseller_settings")
      .select("system_config")
      .eq("id", 1)
      .maybeSingle();
    // deno-lint-ignore no-explicit-any
    const sysCfg: Record<string, any> = (settingsRow?.system_config && typeof settingsRow.system_config === "object")
      ? settingsRow.system_config
      : {};
    const authCfg = sysCfg.auth || {};
    const commerceCfg = sysCfg.commerce || {};
    const cooldownSec = Math.max(15, Math.min(300, Number(authCfg.otp_cooldown_seconds ?? COOLDOWN_SECONDS)));
    const maxPerHour = Math.max(1, Math.min(20, Number(authCfg.otp_max_per_hour ?? MAX_PER_HOUR)));
    const otpSender = String(authCfg.otp_sender_id || "NexBridge").trim().slice(0, 11) || "NexBridge";
    const welcomeBonus = Math.max(0, Math.round(Number(commerceCfg.welcome_bonus_ghs ?? 0) * 100) / 100);

    // ── SEND 6-DIGIT OTP ──────────────────────────────────────────────────
    if (action === "send") {
      const phone = normalizePhone(payload.phone);
      if (phone.length < 10 || phone.length > 15) {
        return jsonResponse({ error: "Enter a valid phone number with country code (e.g. +233 24 000 0000)." });
      }

      // Enforce unique verified phone across all other accounts
      const { data: existingOwner } = await admin
        .from("profiles")
        .select("id")
        .eq("phone", phone)
        .eq("phone_verified", true)
        .neq("id", auth.userId)
        .maybeSingle();

      if (existingOwner) {
        return jsonResponse({
          error: "This phone number is already verified on another NexBridge account.",
          code: "PHONE_ALREADY_IN_USE",
        });
      }

      // Rate-limit checks (60s cooldown + max 5 sends/hour)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data: recentOtps } = await admin
        .from("phone_otps")
        .select("id, created_at")
        .eq("user_id", auth.userId)
        .gte("created_at", oneHourAgo)
        .order("created_at", { ascending: false });

      if (recentOtps && recentOtps.length > 0) {
        const elapsedSec = Math.floor((Date.now() - new Date(recentOtps[0].created_at).getTime()) / 1000);
        if (elapsedSec < cooldownSec) {
          const wait = cooldownSec - elapsedSec;
          return jsonResponse({
            error: `Please wait ${wait}s before requesting another code.`,
            cooldown: wait,
          });
        }
        if (recentOtps.length >= maxPerHour) {
          return jsonResponse({
            error: "Too many verification codes requested. Please try again in an hour.",
          });
        }
      }

      const code = generateSixDigitOtp();
      const codeHash = await sha256Hex(`${code}:${auth.userId}:${phone}`);
      const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

      const { data: otpRow, error: insErr } = await admin
        .from("phone_otps")
        .insert({
          user_id: auth.userId,
          phone,
          code_hash: codeHash,
          attempts: 0,
          expires_at: expiresAt,
        })
        .select("id")
        .single();

      if (insErr || !otpRow) {
        return jsonResponse({ error: "Could not initiate verification. Please try again." });
      }

      const smsRes = await sendTxtConnectOtp(phone, code, otpSender);
      if (!smsRes.ok) {
        await admin.from("phone_otps").delete().eq("id", otpRow.id);
        return jsonResponse({ error: smsRes.error || "Failed to send SMS verification code." });
      }

      return jsonResponse({
        ok: true,
        phone,
        expires_in: 600,
        cooldown: cooldownSec,
      });
    }

    // ── VERIFY 6-DIGIT OTP & LOCK ACCOUNT TYPE ────────────────────────────
    if (action === "verify") {
      const phone = normalizePhone(payload.phone);
      const code = String(payload.code || "").replace(/\D/g, "").trim();
      if (phone.length < 10 || phone.length > 15) {
        return jsonResponse({ error: "Invalid phone number." });
      }
      if (code.length !== 6) {
        return jsonResponse({ error: "Enter the 6-digit verification code sent to your phone." });
      }

      const { data: otpRow } = await admin
        .from("phone_otps")
        .select("*")
        .eq("user_id", auth.userId)
        .eq("phone", phone)
        .is("consumed_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!otpRow) {
        return jsonResponse({ error: "No active verification code found. Please request a new code." });
      }

      if (new Date(otpRow.expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: "This verification code has expired. Request a new code." });
      }

      if (Number(otpRow.attempts || 0) >= MAX_ATTEMPTS) {
        return jsonResponse({ error: "Too many incorrect attempts. Please request a new verification code." });
      }

      const expectedHash = await sha256Hex(`${code}:${auth.userId}:${phone}`);
      if (expectedHash !== otpRow.code_hash) {
        const nextAttempts = Number(otpRow.attempts || 0) + 1;
        await admin.from("phone_otps").update({ attempts: nextAttempts }).eq("id", otpRow.id);
        const left = Math.max(0, MAX_ATTEMPTS - nextAttempts);
        return jsonResponse({
          error: left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} remaining.` : "Incorrect code. Please request a new code.",
        });
      }

      // Re-check uniqueness before marking verified
      const { data: dup } = await admin
        .from("profiles")
        .select("id")
        .eq("phone", phone)
        .eq("phone_verified", true)
        .neq("id", auth.userId)
        .maybeSingle();

      if (dup) {
        return jsonResponse({ error: "This phone number is already verified on another account." });
      }

      // Consume OTP
      await admin
        .from("phone_otps")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", otpRow.id);

      // Load current profile to check if account_type still needs locking (fresh OAuth signup)
      const { data: currentProfile } = await admin
        .from("profiles")
        .select("account_type, account_type_locked, org_name, full_name")
        .eq("id", auth.userId)
        .maybeSingle();

      const updatePatch: Record<string, unknown> = {
        phone,
        phone_verified: true,
        phone_verified_at: new Date().toISOString(),
      };

      if (!currentProfile?.account_type_locked) {
        const reqType = String(payload.account_type || "").toLowerCase().trim();
        const finalType = reqType === "organization" ? "organization" : "personal";
        updatePatch.account_type = finalType;
        updatePatch.account_type_locked = true;
        if (finalType === "organization") {
          const cleanOrg = String(payload.org_name || "").trim();
          if (cleanOrg) updatePatch.org_name = cleanOrg;
        }
      }

      const { data: updated, error: updErr } = await admin
        .from("profiles")
        .update(updatePatch)
        .eq("id", auth.userId)
        .select("id, email, full_name, org_name, phone, role, account_type, account_type_locked, phone_verified, phone_verified_at")
        .single();

      if (updErr) {
        return jsonResponse({ error: updErr.message || "Could not update profile verification status." });
      }

      // Award configurable welcome bonus once upon first phone verification
      let bonusAwarded = 0;
      if (welcomeBonus > 0) {
        const { data: existingBonus } = await admin
          .from("wallet_ledger")
          .select("id")
          .eq("user_id", auth.userId)
          .eq("ref_type", "welcome_bonus")
          .limit(1)
          .maybeSingle();
        if (!existingBonus) {
          const { error: bonusErr } = await admin.rpc("wallet_credit", {
            p_user_id: auth.userId,
            p_amount: welcomeBonus,
            p_memo: "Welcome bonus · Phone verified",
            p_ref_type: "welcome_bonus",
            p_ref_id: auth.userId,
          });
          if (!bonusErr) bonusAwarded = welcomeBonus;
        }
      }

      return jsonResponse({ ok: true, profile: updated, welcome_bonus_ghs: bonusAwarded });
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Internal server error" }, 500);
  }
});
