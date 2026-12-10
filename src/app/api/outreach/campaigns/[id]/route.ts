import { errorResponse } from "@/lib/auth";
import { q, one } from "@/lib/db";
import { requireOutreach, requireOutreachOwner } from "@/lib/outreach";

type Ctx = { params: Promise<{ id: string }> };
const GOALS = ["call", "quote", "booking", "visit", "reply"];
const STATUSES = ["draft", "running", "paused", "done"];

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { tenantId } = await requireOutreach(req);
    const { id } = await params;
    const campaign = await one(`SELECT * FROM wa_outreach_campaigns WHERE id = $1 AND tenant_id = $2`, [Number(id), tenantId]);
    if (!campaign) return Response.json({ ok: false, error: "not_found" }, { status: 404 });
    const prospects = await q(
      `SELECT id, phone, name, company, note, status, draft_text, sent_text, sent_at, followups_sent, last_inbound_at, error, created_at
         FROM wa_prospects WHERE campaign_id = $1 AND tenant_id = $2
        ORDER BY created_at DESC, id DESC LIMIT 2000`,
      [Number(id), tenantId]
    );
    return Response.json({ ok: true, campaign, prospects });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { tenantId } = await requireOutreachOwner(req);
    const { id } = await params;
    const b = await req.json();
    const sets: string[] = [];
    const vals: any[] = [];
    const add = (col: string, v: any) => {
      vals.push(v);
      sets.push(`${col} = $${vals.length}`);
    };
    if (b.name !== undefined) add("name", String(b.name).trim().slice(0, 120) || "Untitled");
    if (b.pitch !== undefined) add("pitch", String(b.pitch).slice(0, 2000));
    if (b.goal !== undefined && GOALS.includes(b.goal)) add("goal", b.goal);
    if (b.language !== undefined) add("language", b.language === "ar" ? "ar" : "en");
    if (b.status !== undefined && STATUSES.includes(b.status)) add("status", b.status);
    if (!sets.length) return Response.json({ ok: false, error: "nothing_to_update" }, { status: 400 });
    vals.push(Number(id), tenantId);
    const row = await one(
      `UPDATE wa_outreach_campaigns SET ${sets.join(", ")}, updated_at = now()
        WHERE id = $${vals.length - 1} AND tenant_id = $${vals.length} RETURNING *`,
      vals
    );
    if (!row) return Response.json({ ok: false, error: "not_found" }, { status: 404 });
    return Response.json({ ok: true, campaign: row });
  } catch (e) {
    return errorResponse(e);
  }
}
