import { notFound, redirect } from "next/navigation";
import { requireTenant } from "@/lib/auth";
import { q, one } from "@/lib/db";
import CampaignClient from "./campaign-client";

export const dynamic = "force-dynamic";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, tenantId } = await requireTenant();
  const { id } = await params;
  const t = await one<{ modules: any }>(`SELECT modules FROM wa_tenants WHERE id = $1`, [tenantId]);
  if (!Array.isArray(t?.modules) || !t!.modules.includes("outreach")) redirect("/desk");

  const campaign = await one(`SELECT * FROM wa_outreach_campaigns WHERE id = $1 AND tenant_id = $2`, [Number(id), tenantId]);
  if (!campaign) notFound();
  const prospects = await q(
    `SELECT id, phone, name, company, note, status, draft_text, sent_text, sent_at, followups_sent, last_inbound_at, error
       FROM wa_prospects WHERE campaign_id = $1 AND tenant_id = $2 ORDER BY created_at DESC, id DESC LIMIT 2000`,
    [Number(id), tenantId]
  );
  const canEdit = session.superAdmin || session.role !== "staff";
  return (
    <CampaignClient
      initialCampaign={JSON.parse(JSON.stringify(campaign))}
      initialProspects={JSON.parse(JSON.stringify(prospects))}
      canEdit={canEdit}
    />
  );
}
