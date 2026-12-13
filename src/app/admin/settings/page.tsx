import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { one } from "@/lib/db";
import SettingsManager from "@/app/admin/settings/settings-client";
import MetaPanel from "@/app/admin/settings/meta-panel";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.superAdmin) redirect("/desk");

  const platformSettings = await one(
    `SELECT dashboard_url, COALESCE(alert_phone,'') AS alert_phone,
            COALESCE(alert_instance,'') AS alert_instance,
            COALESCE(webhook_secret_enforced, false) AS webhook_secret_enforced,
            COALESCE(evolution_url,'') AS evolution_url,
            COALESCE(webhook_url,'') AS webhook_url,
            COALESCE(broadcast_daily_max, 200) AS broadcast_daily_max,
            COALESCE(proactive_enabled, true) AS proactive_enabled
       FROM wa_platform_settings WHERE id = 1`
  );

  const meta = await one(
    `SELECT (COALESCE(meta_access_token,'') <> '') AS connected,
            CASE WHEN COALESCE(meta_access_token,'') <> '' THEN '…' || right(meta_access_token, 4) ELSE '' END AS tail,
            COALESCE(meta_token_status,'') AS status,
            meta_token_checked_at AS checked_at
       FROM wa_platform_settings WHERE id = 1`
  );

  return (
    <>
    <SettingsManager
      initialSettings={platformSettings ?? {
        dashboard_url: "", alert_phone: "", alert_instance: "",
        webhook_secret_enforced: false, evolution_url: "", webhook_url: "",
        broadcast_daily_max: 200, proactive_enabled: true,
      }}
    />
    <MetaPanel
      initial={{
        connected: !!meta?.connected,
        tail: meta?.tail ?? "",
        status: meta?.status ?? "",
        checked_at: meta?.checked_at ? new Date(meta.checked_at).toISOString() : null,
      }}
    />
    </>
  );
}
