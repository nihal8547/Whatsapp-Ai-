import { requireSession, errorResponse, AuthError } from "@/lib/auth";
import { one } from "@/lib/db";

/**
 * Agency Meta connection.
 * One Meta access token (System User in Webbea's Business Manager with ads_read; the client ad
 * accounts are shared to that Business Manager) is used by n8n to look up Click-to-WhatsApp ad ids.
 *
 * GET  -> { connected, tail, status, checked_at }   (the token itself is never returned)
 * PUT  -> { token }  save + verify. Empty token disconnects.
 * POST -> re-test the saved token
 */

const GRAPH = "https://graph.facebook.com/v21.0";

function requireSuperAdmin(session: { superAdmin: boolean }) {
  if (!session.superAdmin) throw new AuthError("forbidden", 403);
}

async function verify(token: string): Promise<{ ok: boolean; status: string }> {
  try {
    const r = await fetch(`${GRAPH}/me?fields=id,name&access_token=${encodeURIComponent(token)}`, {
      signal: AbortSignal.timeout(10000),
    });
    const d: any = await r.json().catch(() => ({}));
    if (r.ok && d?.id) return { ok: true, status: `ok: ${String(d.name || d.id).slice(0, 80)}` };
    return { ok: false, status: `error: ${String(d?.error?.message || r.status).slice(0, 160)}` };
  } catch (e: any) {
    return { ok: false, status: `error: ${String(e?.message || "network").slice(0, 160)}` };
  }
}

async function read() {
  const row = await one<{ t: string | null; s: string | null; c: string | null }>(
    `SELECT meta_access_token AS t, meta_token_status AS s, meta_token_checked_at AS c
       FROM wa_platform_settings WHERE id = 1`
  );
  const t = row?.t || "";
  return {
    connected: t.length > 0,
    tail: t ? `…${t.slice(-4)}` : "",
    status: row?.s || "",
    checked_at: row?.c || null,
  };
}

export async function GET() {
  try {
    const session = await requireSession();
    requireSuperAdmin(session);
    return Response.json({ ok: true, ...(await read()) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(req: Request) {
  try {
    const session = await requireSession();
    requireSuperAdmin(session);
    const b = await req.json();
    const token = String(b.token || "").trim();

    if (token && !/^[A-Za-z0-9_-]{30,600}$/.test(token)) {
      return Response.json({ ok: false, error: "invalid_token_format" }, { status: 400 });
    }

    const v = token ? await verify(token) : { ok: true, status: "" };
    await one(
      `INSERT INTO wa_platform_settings (id, meta_access_token, meta_token_status, meta_token_checked_at)
       VALUES (1, NULLIF($1, ''), NULLIF($2, ''), CASE WHEN $1 = '' THEN NULL ELSE now() END)
       ON CONFLICT (id) DO UPDATE
         SET meta_access_token = EXCLUDED.meta_access_token,
             meta_token_status = EXCLUDED.meta_token_status,
             meta_token_checked_at = EXCLUDED.meta_token_checked_at,
             updated_at = now()
       RETURNING id`,
      [token, v.status]
    );
    return Response.json({ ok: true, valid: v.ok, ...(await read()) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST() {
  try {
    const session = await requireSession();
    requireSuperAdmin(session);
    const row = await one<{ t: string | null }>(`SELECT meta_access_token AS t FROM wa_platform_settings WHERE id = 1`);
    if (!row?.t) return Response.json({ ok: false, error: "not_connected" }, { status: 400 });
    const v = await verify(row.t);
    await one(
      `UPDATE wa_platform_settings SET meta_token_status = $1, meta_token_checked_at = now() WHERE id = 1 RETURNING id`,
      [v.status]
    );
    return Response.json({ ok: true, valid: v.ok, ...(await read()) });
  } catch (e) {
    return errorResponse(e);
  }
}
