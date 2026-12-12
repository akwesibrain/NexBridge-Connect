// Supabase Edge Function: sms-gateway
// Proxies authenticated outbound SMS requests to TxtConnect API
// (https://api.txtconnect.net/dev/api/sms) using the server-side
// TXTCONNECT_API_KEY secret, with atomic GHS wallet debiting and logging.

import { corsHeaders, jsonResponse, getAdminClient, getUserFromRequest } from "../_shared/supabase.ts";

const DEFAULT_BASE_URL = "https://api.txtconnect.net/dev/api/sms";

const GSM_CHARS =
  "@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà\r\n";
const GSM_EXT = "^{}\\[~]|€";

function analyzeSms(text: string) {
  const unicode = [...text].some((c) => !GSM_CHARS.includes(c) && !GSM_EXT.includes(c));
  let len = 0;
  for (const c of text) len += !unicode && GSM_EXT.includes(c) ? 2 : 1;
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const segments = len === 0 ? 0 : len <= single ? 1 : Math.ceil(len / multi);
  return { unicode, segments: Math.max(1, segments) };
}

function mapProviderStatus(msg = ""): string {
  const m = msg.toLowerCase();
  if (m.includes("delivered")) return "delivered";
  if (m.includes("fail") || m.includes("reject") || m.includes("undeliver") || m.includes("error")) return "failed";
  if (m.includes("pending") || m.includes("queue") || m.includes("sent")) return "pending";
  return "pending";
}

function getTxtConnectConfig() {
  const apiKey = Deno.env.get("TXTCONNECT_API_KEY") || "";
  const baseUrl = (Deno.env.get("TXTCONNECT_BASE_URL") || DEFAULT_BASE_URL).replace(/\/+$/, "");
  return { apiKey, baseUrl };
}

async function callTxtConnect(
  path: string,
  method: "GET" | "POST",
  body?: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const { apiKey, baseUrl } = getTxtConnectConfig();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      data: { error: "TXTCONNECT_API_KEY is not configured in Supabase Edge Function secrets." },
    };
  }
  const init: RequestInit = {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
    },
    ...(method === "POST" && body ? { body: JSON.stringify(body) } : {}),
  };
  const res = await fetch(`${baseUrl}${path}`, init);
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    data = { msg: await res.text().catch(() => "Invalid response from SMS gateway") };
  }
  return { ok: res.ok, status: res.status, data };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const auth = await getUserFromRequest(req);
    if (!auth) return jsonResponse({ error: "Unauthorized" }, 401);

    const payload = await req.json().catch(() => ({}));
    const action = String(payload.action || "").trim();
    const admin = getAdminClient();

    // ── Check upstream TxtConnect balance (admin-only) ────────────────────
    if (action === "balance") {
      if (auth.role !== "admin") return jsonResponse({ error: "Forbidden" }, 403);
      const t0 = Date.now();
      const res = await callTxtConnect("/checkbalance", "GET");
      const ms = Date.now() - t0;
      if (!res.ok) {
        return jsonResponse({ error: String(res.data?.error || res.data?.msg || `Gateway HTTP ${res.status}`), ms }, 200);
      }
      const outer = (res.data?.data as Record<string, unknown>) || {};
      const inner = (outer?.data as Record<string, unknown>) || {};
      if (outer?.in_error === true) {
        return jsonResponse({ error: String(outer?.reason || outer?.message || "Balance lookup failed"), ms }, 200);
      }
      return jsonResponse({
        sms: Number(inner?.sms ?? 0),
        message: String(outer?.reason || outer?.message || "OK"),
        point_in_time: outer?.point_in_time || null,
        ms,
      });
    }

    // ── Send Single or Multi-recipient SMS (POST /send) ───────────────────
    if (action === "send") {
      const from = String(payload.from || "").trim();
      const sms = String(payload.sms || "").trim();
      const rawRecipients = Array.isArray(payload.recipients)
        ? payload.recipients
        : payload.to
        ? [payload.to]
        : [];
      const recipients = rawRecipients
        .map((r: unknown) => String(r || "").replace(/\s+/g, "").trim())
        .filter(Boolean)
        .slice(0, 100);

      if (!from || from.length < 2 || from.length > 11) {
        return jsonResponse({ error: "Sender ID must be 2–11 characters." });
      }
      if (!sms) return jsonResponse({ error: "Message content cannot be empty." });
      if (recipients.length === 0) return jsonResponse({ error: "At least one recipient number is required." });

      const { unicode: detectedUnicode, segments } = analyzeSms(sms);
      const unicodeStr =
        payload.unicode === "unicode" || payload.unicode === "regular"
          ? String(payload.unicode)
          : detectedUnicode
          ? "unicode"
          : "regular";
      const isUnicode = unicodeStr === "unicode";

      // Read per-segment GHS rate from reseller_settings
      const { data: cfg } = await admin
        .from("reseller_settings")
        .select("sms_rate_ghs")
        .eq("id", 1)
        .maybeSingle();
      const ratePerSegment = Number(cfg?.sms_rate_ghs ?? 0.04);
      const costPerRecipient = Math.round(segments * ratePerSegment * 10000) / 10000;
      const totalCharge = Math.round(costPerRecipient * recipients.length * 100) / 100;

      // Atomically debit total charge upfront if > 0
      if (totalCharge > 0) {
        const { error: debitErr } = await admin.rpc("wallet_debit", {
          p_user_id: auth.user.id,
          p_amount: totalCharge,
          p_memo: `SMS · ${from} (${recipients.length} recipient${recipients.length === 1 ? "" : "s"}, ${segments} seg)`,
          p_ref_type: "sms_send",
          p_ref_id: null,
        });
        if (debitErr) {
          const msg = debitErr.message?.includes("INSUFFICIENT_BALANCE")
            ? `Insufficient GHS wallet balance. Required: GHS ${totalCharge.toFixed(2)}.`
            : debitErr.message;
          return jsonResponse({ error: msg });
        }
      }

      const results: Array<Record<string, unknown>> = [];
      let failedCount = 0;

      for (const to of recipients) {
        const res = await callTxtConnect("/send", "POST", {
          to,
          from,
          unicode: unicodeStr,
          sms,
        });
        const inner = (res.data?.data as Record<string, unknown>) || {};
        const hasErr = !res.ok || inner?.in_error === true || Boolean(res.data?.error);
        const messageId = res.data?.messageId ? String(res.data.messageId) : null;
        const providerMsg = String(res.data?.error || inner?.reason || res.data?.msg || (hasErr ? "Send failed" : "Sms send Successful"));

        if (hasErr) failedCount += 1;

        const { data: inserted } = await admin
          .from("sms_messages")
          .insert({
            user_id: auth.user.id,
            provider_message_id: messageId,
            recipient: to,
            sender_id: from,
            content: sms,
            unicode: isUnicode,
            segments,
            cost_ghs: hasErr ? 0 : costPerRecipient,
            status: hasErr ? "failed" : "pending",
            provider_msg: providerMsg,
          })
          .select("*")
          .single();

        results.push({
          to,
          ok: !hasErr,
          messageId,
          msg: providerMsg,
          record: inserted || null,
        });
      }

      // Reverse wallet debit for any failed recipients
      if (failedCount > 0 && totalCharge > 0) {
        const refundAmt = Math.round(costPerRecipient * failedCount * 100) / 100;
        if (refundAmt > 0) {
          await admin.rpc("wallet_credit", {
            p_user_id: auth.user.id,
            p_amount: refundAmt,
            p_memo: `Reversal · ${failedCount} failed SMS`,
            p_ref_type: "sms_send_reversal",
            p_ref_id: null,
          });
        }
      }

      const sentCount = recipients.length - failedCount;
      if (sentCount === 0) {
        return jsonResponse({
          error: String(results[0]?.msg || "Failed to send SMS"),
          results,
        });
      }

      return jsonResponse({
        ok: true,
        sent: sentCount,
        failed: failedCount,
        segments,
        cost_ghs: Math.round(costPerRecipient * sentCount * 100) / 100,
        messageId: results.find((r) => r.messageId)?.messageId || null,
        results,
      });
    }

    // ── Check SMS Delivery Status (POST /getstatus) ───────────────────────
    if (action === "status") {
      const ids: string[] = Array.isArray(payload.messageIds)
        ? payload.messageIds.map((x: unknown) => String(x || "").trim()).filter(Boolean).slice(0, 50)
        : payload.messageId
        ? [String(payload.messageId).trim()]
        : [];
      if (ids.length === 0) return jsonResponse({ error: "messageId is required." });

      const updates: Array<Record<string, unknown>> = [];
      for (const messageId of ids) {
        // Verify ownership for non-admins
        let query = admin
          .from("sms_messages")
          .select("id, user_id, provider_message_id")
          .eq("provider_message_id", messageId);
        if (auth.role !== "admin") query = query.eq("user_id", auth.user.id);
        const { data: row } = await query.maybeSingle();
        if (!row) {
          updates.push({ messageId, error: "Message not found" });
          continue;
        }

        const res = await callTxtConnect("/getstatus", "POST", { messageId });
        if (!res.ok) {
          updates.push({ messageId, error: String(res.data?.error || res.data?.msg || `HTTP ${res.status}`) });
          continue;
        }
        const msg = String(res.data?.msg || "Status retrieved");
        const status = mapProviderStatus(msg);
        await admin
          .from("sms_messages")
          .update({ status, provider_msg: msg, updated_at: new Date().toISOString() })
          .eq("id", row.id);
        updates.push({ messageId, msg, status });
      }

      return jsonResponse(
        ids.length === 1 && !Array.isArray(payload.messageIds) ? updates[0] : { results: updates }
      );
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Internal server error" }, 500);
  }
});
