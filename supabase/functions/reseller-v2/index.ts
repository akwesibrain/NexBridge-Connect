import {
  corsHeaders,
  dispatchResellerAction,
  getAdminClient,
  jsonResponse,
  loadSettings,
  sha256Hex,
} from "../_shared/supabase.ts";

async function parseRequestBody(
  req: Request,
): Promise<Record<string, unknown> | null> {
  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();

  if (contentType.includes("application/json")) {
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return null;
      }
      return parsed as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await req.formData();
      const out: Record<string, unknown> = {};
      for (const [k, v] of formData.entries()) {
        out[k] = typeof v === "string" ? v : v.name;
      }
      return out;
    } catch {
      return null;
    }
  }

  // Default: application/x-www-form-urlencoded (or fallback JSON if raw body starts with "{")
  try {
    const raw = await req.text();
    const trimmed = raw.trim();
    if (!trimmed) return {};
    if (trimmed.startsWith("{")) {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    }
    const params = new URLSearchParams(trimmed);
    const out: Record<string, unknown> = {};
    for (const [k, v] of params.entries()) {
      out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const payload = await parseRequestBody(req);
    if (!payload) {
      return jsonResponse({ error: "Invalid request payload" }, 400);
    }

    const rawKey = String(payload.key ?? "").trim();
    if (!rawKey) {
      return jsonResponse({ error: "Invalid API key" }, 401);
    }

    const admin = getAdminClient();
    const keyHash = await sha256Hex(rawKey);

    const { data: apiKey, error: keyError } = await admin
      .from("api_keys")
      .select("id, user_id, status, scope")
      .eq("key_hash", keyHash)
      .eq("status", "active")
      .maybeSingle();

    if (keyError || !apiKey) {
      return jsonResponse({ error: "Invalid API key" }, 401);
    }

    // Update last_used_at without blocking response if it fails
    await admin
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", apiKey.id);

    const action = String(payload.action ?? "").trim();
    if (!action) {
      return jsonResponse({ error: "Incorrect request" }, 400);
    }

    const { key: _ignoredKey, action: _ignoredAction, ...params } = payload;
    const settings = await loadSettings(admin);

    const { status, body } = await dispatchResellerAction(
      {
        admin,
        userId: apiKey.user_id,
        isAdmin: false,
        mode: "v2",
        settings,
      },
      action,
      params,
    );

    return jsonResponse(body, status);
  } catch (err) {
    console.error("[reseller-v2] unexpected error:", err instanceof Error ? err.message : "unknown");
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});
