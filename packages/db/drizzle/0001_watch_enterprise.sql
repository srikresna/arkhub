CREATE TABLE IF NOT EXISTS watch_alert_reads (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_id text NOT NULL REFERENCES watch_alert_history(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, alert_id)
);

CREATE INDEX IF NOT EXISTS watch_alert_reads_alert_idx
  ON watch_alert_reads (alert_id);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id text PRIMARY KEY,
  actor_user_id text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  metadata_json jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx
  ON admin_audit_logs (created_at);

CREATE INDEX IF NOT EXISTS admin_audit_logs_actor_idx
  ON admin_audit_logs (actor_user_id);

ALTER TABLE watch_alert_history
  ADD COLUMN IF NOT EXISTS dedup_key text;

CREATE UNIQUE INDEX IF NOT EXISTS watch_alert_history_dedup_key_idx
  ON watch_alert_history (dedup_key);

CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_ts_idx
  ON watch_domain_raw (domain, record_ts);

CREATE INDEX IF NOT EXISTS watch_news_intel_assets_gin_idx
  ON watch_news_intel USING gin (assets_json);
