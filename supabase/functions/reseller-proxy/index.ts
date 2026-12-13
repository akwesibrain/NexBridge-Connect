import {
  corsHeaders,
  dispatchResellerAction,
  getAdminClient,
  getUserFromRequest,
  jsonResponse,
  loadSettings,
} from "../_shared/supabase.ts";

Deno.serve(async (req: Request): Promise<Response> => {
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

    let payload: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    const action = String(payload.action ?? "").trim();
    if (!action) {
      return jsonResponse({ error: "Action is required" }, 400);
    }

    const { action: _ignored, ...params } = payload;
    const settings = await loadSettings(admin);

    const { status, body } = await dispatchResellerAction(
      {
        admin,
        userId: auth.userId,
        isAdmin: auth.role === "admin",
        suspended: auth.suspended,
        mode: "proxy",
        settings,
      },
      action,
      params,
    );

    return jsonResponse(body, status);
  } catch (err) {
    console.error("[reseller-proxy] unexpected error:", err instanceof Error ? err.message : "unknown");
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});
