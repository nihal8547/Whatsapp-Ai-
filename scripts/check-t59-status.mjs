import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  try {
    const t = await client.query("SELECT id, name, status, trial_ends_at FROM wa_tenants WHERE id = 59;");
    const bs = await client.query("SELECT tenant_id, bot_enabled, admin_phone FROM wa_bot_settings WHERE tenant_id = 59;");
    console.log("Tenant 59 status:", t.rows);
    console.log("Tenant 59 bot_settings:", bs.rows);
  } finally {
    client.release();
    await pool.end();
  }
}
run();
