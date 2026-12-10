import { errorResponse } from "@/lib/auth";
import { q, one } from "@/lib/db";
import { requireOutreach, requireOutreachOwner } from "@/lib/outreach";

const GOALS = ["call", "quote", "booking", "visit", "reply"];

export async function GET(req: Request) {
  try {
    const { tenantId } = await requireOutreach(req);
    const rows = await q(
      `SELECT c.*,
              count(p.*)::int AS total,
              count(*) FILTER (WHERE p.status = 'drafted')::int AS drafted,
              count(*) FILTER (WHERE p.status = 'approved')::int AS approved,
              count(*) FILTER (WHERE p.status IN ('sent','replied','interested','meeting','won','lost'))::int AS contacted,
              count(*) FILTER (WHERE p.status IN ('replied','interested','meeting','won'))::int AS replied,
              count(*) FILTER (WHERE p.status = 'won')::int AS won
         FROM wa_outreach_campaigns c
         LEFT JOIN wa_prospects p ON p.campaign_id = c.id
        WHERE c.tenant_id = $1
        GROUP BY c.id
        ORDER BY c.created_at DESC`,
      [tenantId]
    );
    return Response.json({ ok: true, campaigns: rows });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const { tenantId } = await requireOutreachOwner(req);
    const b = await req.json();
    const name = String(b.name ?? "").trim().slice(0, 120);
    if (!name) return Response.json({ ok: false, error: "name_required" }, { status: 400 });
    const goal = GOALS.includes(b.goal) ? b.goal : "call";
    const row = await one(
      `INSERT INTO wa_outreach_campaigns (tenant_id, name, pitch, goal, language)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [tenantId, name, String(b.pitch ?? "").slice(0, 2000), goal, b.language === "ar" ? "ar" : "en"]
    );
    return Response.json({ ok: true, campaign: row });
  } catch (e) {
    return errorResponse(e);
  }
}
