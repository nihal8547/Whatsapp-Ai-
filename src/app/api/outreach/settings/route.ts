import { errorResponse } from "@/lib/auth";
import { one } from "@/lib/db";
import { cleanOutreachSettings, getOutreachSettings, requireOutreach, requireOutreachOwner } from "@/lib/outreach";

export async function GET(req: Request) {
  try {
    const { tenantId } = await requireOutreach(req);
    return Response.json({ ok: true, settings: await getOutreachSettings(tenantId) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(req: Request) {
  try {
    const { tenantId } = await requireOutreachOwner(req);
    const body = await req.json();
    const next = cleanOutreachSettings(body, await getOutreachSettings(tenantId));
    await one(
      `UPDATE wa_bot_settings SET outreach_settings = $2::jsonb WHERE tenant_id = $1 RETURNING tenant_id`,
      [tenantId, JSON.stringify(next)]
    );
    return Response.json({ ok: true, settings: next });
  } catch (e) {
    return errorResponse(e);
  }
}
