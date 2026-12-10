import { errorResponse } from "@/lib/auth";
import { one } from "@/lib/db";
import { PROSPECT_STAGES, requireOutreachOwner } from "@/lib/outreach";

type Ctx = { params: Promise<{ id: string }> };

/** body: { action: 'save'|'approve'|'unapprove'|'skip'|'unskip'|'stage', draft_text?, stage? } */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { tenantId } = await requireOutreachOwner(req);
    const { id } = await params;
    const b = await req.json();
    const p = await one<{ status: string; draft_text: string | null }>(
      `SELECT status, draft_text FROM wa_prospects WHERE id = $1 AND tenant_id = $2`,
      [Number(id), tenantId]
    );
    if (!p) return Response.json({ ok: false, error: "not_found" }, { status: 404 });

    const text = b.draft_text === undefined ? p.draft_text : String(b.draft_text).trim().slice(0, 1200);
    let status = p.status;
    let approvedAt = false;

    switch (b.action) {
      case "save":
        if (!["new", "drafted", "approved"].includes(p.status)) return bad("cannot_edit_after_send");
        status = text ? (p.status === "approved" ? "approved" : "drafted") : "new";
        break;
      case "approve":
        if (!["drafted", "approved"].includes(p.status) || !text) return bad("nothing_to_approve");
        status = "approved";
        approvedAt = true;
        break;
      case "unapprove":
        if (p.status === "approved") status = "drafted";
        break;
      case "skip":
        if (["sent", "replied", "interested", "meeting", "won"].includes(p.status)) return bad("already_contacted");
        status = "skipped";
        break;
      case "unskip":
        if (p.status === "skipped") status = text ? "drafted" : "new";
        break;
      case "stage":
        if (!PROSPECT_STAGES.includes(b.stage)) return bad("invalid_stage");
        if (["opted_out"].includes(b.stage)) return bad("cannot_set_opted_out");
        status = b.stage;
        break;
      default:
        return bad("invalid_action");
    }

    const row = await one(
      `UPDATE wa_prospects
          SET status = $3, draft_text = $4, updated_at = now(),
              approved_at = CASE WHEN $5 THEN now() ELSE approved_at END
        WHERE id = $1 AND tenant_id = $2
        RETURNING id, phone, name, company, note, status, draft_text, sent_text, sent_at, followups_sent, last_inbound_at, error`,
      [Number(id), tenantId, status, text, approvedAt]
    );
    return Response.json({ ok: true, prospect: row });
  } catch (e) {
    return errorResponse(e);
  }
}

function bad(error: string) {
  return Response.json({ ok: false, error }, { status: 400 });
}
