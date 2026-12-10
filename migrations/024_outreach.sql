-- Lead Outreach module (module code: 'outreach').
-- Cold outreach to numbers the tenant uploads. Sending, drafting and follow-ups run in n8n.

CREATE TABLE IF NOT EXISTS wa_outreach_campaigns (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES wa_tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  pitch TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL DEFAULT 'call' CHECK (goal IN ('call', 'quote', 'booking', 'visit', 'reply')),
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'running', 'paused', 'done')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wa_outreach_campaigns_tenant_idx ON wa_outreach_campaigns (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wa_prospects (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES wa_tenants(id) ON DELETE CASCADE,
  campaign_id INT NOT NULL REFERENCES wa_outreach_campaigns(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  name TEXT,
  company TEXT,
  note TEXT,
  source TEXT NOT NULL DEFAULT 'upload',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN (
    'new', 'drafted', 'approved', 'sent', 'replied', 'interested', 'meeting', 'won', 'lost',
    'opted_out', 'skipped', 'failed'
  )),
  draft_text TEXT,
  sent_text TEXT,
  approved_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  followups_sent INT NOT NULL DEFAULT 0,
  next_followup_at TIMESTAMPTZ,
  last_inbound_at TIMESTAMPTZ,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, phone)
);
CREATE INDEX IF NOT EXISTS wa_prospects_campaign_idx ON wa_prospects (campaign_id, status);
CREATE INDEX IF NOT EXISTS wa_prospects_tenant_phone_idx ON wa_prospects (tenant_id, phone);
CREATE INDEX IF NOT EXISTS wa_prospects_due_idx ON wa_prospects (tenant_id, status, next_followup_at);

ALTER TABLE wa_bot_settings ADD COLUMN IF NOT EXISTS outreach_settings JSONB NOT NULL DEFAULT '{}'::jsonb;
