import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== 1. DATABASE CONNECTION & COUNTS ===");
    const tenants = await client.query("SELECT count(*) FROM wa_tenants;");
    const contacts = await client.query("SELECT count(*) FROM wa_contacts;");
    const messages = await client.query("SELECT count(*) FROM wa_messages;");
    const orders = await client.query("SELECT count(*) FROM wa_orders;");
    const instances = await client.query("SELECT count(*) FROM wa_instances;");
    console.log({
      tenants: tenants.rows[0].count,
      contacts: contacts.rows[0].count,
      messages: messages.rows[0].count,
      orders: orders.rows[0].count,
      instances: instances.rows[0].count,
    });

    console.log("\n=== 2. INSTANCES HEALTH ===");
    const instList = await client.query(`
      SELECT i.tenant_id, t.name as tenant_name, i.instance_name, i.status, i.last_event_at, i.disconnected_since
      FROM wa_instances i
      JOIN wa_tenants t ON t.id = i.tenant_id
      ORDER BY i.tenant_id;
    `);
    console.log(instList.rows);

    console.log("\n=== 3. RECENT SAFETY EVENTS (LAST 24 HOURS) ===");
    const safety = await client.query(`
      SELECT s.tenant_id, t.name, s.kind, s.detail, s.created_at
      FROM wa_safety_events s
      JOIN wa_tenants t ON t.id = s.tenant_id
      WHERE s.created_at > now() - interval '24 hours'
      ORDER BY s.created_at DESC LIMIT 10;
    `);
    console.log(safety.rows);

    console.log("\n=== 4. RECENT ORDERS ===");
    const ordList = await client.query(`
      SELECT o.id, o.tenant_id, t.name as tenant_name, o.order_no, o.status, o.total, o.currency, o.customer_name, o.placed_at
      FROM wa_orders o
      JOIN wa_tenants t ON t.id = o.tenant_id
      ORDER BY o.placed_at DESC LIMIT 10;
    `);
    console.log(ordList.rows);

    console.log("\n=== 5. RECENT FAILED OUTBOUND MESSAGES (IF ANY) ===");
    const failedMsgs = await client.query(`
      SELECT count(*)
      FROM wa_messages
      WHERE direction = 'out' AND created_at > now() - interval '24 hours';
    `);
    console.log("Outbound messages in last 24h:", failedMsgs.rows[0].count);

  } finally {
    client.release();
    await pool.end();
  }
}
run();
