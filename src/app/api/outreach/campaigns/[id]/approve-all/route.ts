import { errorResponse } from "@/lib/auth";
import { one } from "@/lib/db";
import { requireOutreachOwner } from "@/lib/outreach";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { tenantId } = await requireOutreachOwner(req);
    const { id } = await params;
    const row = await one<{ n: number }>(
      `WITH u AS (
         UPDATE wa_prospects SET status = 'approved', approved_at = now(), updated_at = now()
          WHERE tenant_id = $1 AND campaign_id = $2 AND status = 'drafted' AND coalesce(trim(draft_text),'') <> ''
          RETURNING 1)
       SELECT count(*)::int AS n FROM u`,
      [tenantId, Number(id)]
    );
    return Response.json({ ok: true, approved: row?.n ?? 0 });
  } catch (e) {
    return errorResponse(e);
  }
}
