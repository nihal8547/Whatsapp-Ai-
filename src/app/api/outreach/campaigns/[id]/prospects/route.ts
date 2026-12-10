import { errorResponse } from "@/lib/auth";
import { q, one, tx } from "@/lib/db";
import { parseProspects, requireOutreachOwner } from "@/lib/outreach";

type Ctx = { params: Promise<{ id: string }> };

/** Add numbers (pasted text or CSV content). Existing customers and opted-out numbers are skipped. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { tenantId } = await requireOutreachOwner(req);
    const { id } = await params;
    const campaignId = Number(id);
    const b = await req.json();

    if (!b.confirmBusiness) {
      return Response.json(
        { ok: false, error: "confirmation_required", message: "Confirm these are business contacts you may lawfully message." },
        { status: 400 }
      );
    }
    const campaign = await one(`SELECT id FROM wa_outreach_campaigns WHERE id = $1 AND tenant_id = $2`, [campaignId, tenantId]);
    if (!campaign) return Response.json({ ok: false, error: "not_found" }, { status: 404 });

    const parsed = parseProspects(String(b.text ?? ""), String(b.countryPrefix ?? "974").replace(/\D/g, "") || "974");
    if (parsed.error) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
    if (!parsed.rows.length) return Response.json({ ok: false, error: "no_valid_numbers", invalid: parsed.invalid.slice(0, 10) }, { status: 400 });

    const phones = parsed.rows.map((r) => r.phone);

    // Never cold-message: opted-out numbers, or anyone who has already written to this business.
    const blocked = await q<{ phone: string; reason: string }>(
      `SELECT phone, 'opted_out' AS reason FROM wa_contacts WHERE tenant_id = $1 AND phone = ANY($2) AND consent_status = 'opted_out'
       UNION
       SELECT DISTINCT phone, 'existing_customer' FROM wa_messages
        WHERE tenant_id = $1 AND phone = ANY($2) AND direction = 'inbound'`,
      [tenantId, phones]
    );
    const blockedMap = new Map(blocked.map((r) => [r.phone, r.reason]));

    const result = await tx(async (client) => {
      let added = 0, existing = 0, skippedOptedOut = 0, skippedCustomers = 0;
      for (const r of parsed.rows) {
        const why = blockedMap.get(r.phone);
        if (why === "opted_out") { skippedOptedOut++; continue; }
        if (why === "existing_customer") { skippedCustomers++; continue; }
        const ins = await client.query(
          `INSERT INTO wa_prospects (tenant_id, campaign_id, phone, name, company, note, source)
           VALUES ($1, $2, $3, NULLIF($4,''), NULLIF($5,''), NULLIF($6,''), 'upload')
           ON CONFLICT (campaign_id, phone) DO NOTHING RETURNING id`,
          [tenantId, campaignId, r.phone, r.name, r.company, r.note]
        );
        if (ins.rowCount) added++; else existing++;
      }
      return { added, existing, skippedOptedOut, skippedCustomers };
    });

    return Response.json({
      ok: true,
      ...result,
      invalid: parsed.invalid.length,
      duplicatesInFile: parsed.duplicates,
      invalidSamples: parsed.invalid.slice(0, 5),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
