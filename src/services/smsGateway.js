/**
 * src/services/smsGateway.js — Frontend client for the TxtConnect SMS Gateway
 * Edge Function (`sms-gateway`) and `sms_messages` Postgres history.
 *
 * The TXTCONNECT_API_KEY never touches the browser; it lives strictly in
 * Supabase Edge Function secrets.
 */
import { supabase, isSupabaseConfigured } from "../lib/supabase";

async function invokeGateway(body) {
  if (!isSupabaseConfigured || !supabase) {
    return { error: "Supabase is not configured." };
  }
  const { data, error } = await supabase.functions.invoke("sms-gateway", { body });
  if (error) {
    return { error: error.message || "SMS gateway request failed" };
  }
  return data || { error: "Empty response from SMS gateway" };
}

export async function sendSms({ recipients, to, from, sms, unicode }) {
  const res = await invokeGateway({ action: "send", recipients, to, from, sms, unicode });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("nxb:wallet-refresh"));
  }
  return res;
}

export async function checkSmsStatus(messageIdOrIds) {
  const body = Array.isArray(messageIdOrIds)
    ? { action: "status", messageIds: messageIdOrIds }
    : { action: "status", messageId: messageIdOrIds };
  return invokeGateway(body);
}

export async function checkGatewayBalance() {
  return invokeGateway({ action: "balance" });
}

export async function fetchSmsMessages(limit = 100) {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session?.user) return [];
  const { data, error } = await supabase
    .from("sms_messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("Failed to fetch sms_messages:", error.message);
    return [];
  }
  return (data || []).map((r) => ({
    id: r.id,
    messageId: r.provider_message_id,
    recipient: r.recipient,
    sender: r.sender_id,
    content: r.content,
    unicode: r.unicode,
    segments: r.segments,
    cost: Number(r.cost_ghs || 0),
    status: r.status,
    providerMsg: r.provider_msg,
    date: r.created_at,
  }));
}
