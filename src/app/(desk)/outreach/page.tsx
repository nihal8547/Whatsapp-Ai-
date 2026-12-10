import { redirect } from "next/navigation";
import { requireTenant } from "@/lib/auth";
import { q, one } from "@/lib/db";
import { getOutreachSettings } from "@/lib/outreach";
import OutreachClient from "./outreach-client";

export const dynamic = "force-dynamic";

export default async function OutreachPage() {
  const { session, tenantId } = await requireTenant();
  const t = await one<{ modules: any }>(`SELECT modules FROM wa_tenants WHERE id = $1`, [tenantId]);
  if (!Array.isArray(t?.modules) || !t!.modules.includes("outreach")) redirect("/desk");

  const campaigns = await q(
    `SELECT c.id, c.name, c.goal, c.status, c.created_at,
            count(p.*)::int AS total,
            count(*) FILTER (WHERE p.status = 'drafted')::int AS drafted,
            count(*) FILTER (WHERE p.status = 'approved')::int AS approved,
            count(*) FILTER (WHERE p.status IN ('sent','replied','interested','meeting','won','lost'))::int AS contacted,
            count(*) FILTER (WHERE p.status IN ('replied','interested','meeting','won'))::int AS replied,
            count(*) FILTER (WHERE p.status = 'won')::int AS won
       FROM wa_outreach_campaigns c
       LEFT JOIN wa_prospects p ON p.campaign_id = c.id
      WHERE c.tenant_id = $1
      GROUP BY c.id ORDER BY c.created_at DESC`,
    [tenantId]
  );
  const settings = await getOutreachSettings(tenantId);
  const canEdit = session.superAdmin || session.role !== "staff";

  return <OutreachClient initialCampaigns={JSON.parse(JSON.stringify(campaigns))} initialSettings={settings} canEdit={canEdit} />;
}
