-- Migration 025: Meta Ads connection (agency token) + cache of ad details
-- Additive and safe to run repeatedly.
--
-- How it works:
--   * A Click-to-WhatsApp ad attaches its ad id (sourceId) to the customer's first message.
--     The bot already stores that in wa_ad_clicks.source_id.
--   * With an agency Meta token saved in wa_platform_settings.meta_access_token, n8n looks the ad id
--     up in the Meta Graph API and caches name / campaign / creative text here.
--   * The AI then knows exactly which ad the customer came from; the dashboard shows real ad names.

ALTER TABLE wa_platform_settings
  ADD COLUMN IF NOT EXISTS meta_access_token      TEXT,
  ADD COLUMN IF NOT EXISTS meta_token_status      TEXT,
  ADD COLUMN IF NOT EXISTS meta_token_checked_at  TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS wa_meta_ads (
  tenant_id       INT          NOT NULL REFERENCES wa_tenants(id) ON DELETE CASCADE,
  ad_id           TEXT         NOT NULL,
  ad_name         TEXT,
  status          TEXT,
  campaign_id     TEXT,
  campaign_name   TEXT,
  objective       TEXT,
  adset_name      TEXT,
  headline        TEXT,
  primary_text    TEXT,
  call_to_action  TEXT,
  image_url       TEXT,
  fetch_error     TEXT,
  fetched_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, ad_id)
);
CREATE INDEX IF NOT EXISTS wa_meta_ads_fetched_idx ON wa_meta_ads (fetched_at DESC);
