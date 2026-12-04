CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  locale text NOT NULL DEFAULT 'id',
  theme text NOT NULL DEFAULT 'light',
  discord_user_id text UNIQUE,
  discord_username text,
  telegram_user_id text UNIQUE,
  telegram_username text,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  ip_address text,
  user_agent text,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS verifications (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS telegram_link_codes (
  code text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  priority integer NOT NULL DEFAULT 10,
  badge_tone text NOT NULL DEFAULT 'neutral',
  is_default boolean NOT NULL DEFAULT false,
  is_system boolean NOT NULL DEFAULT false,
  is_mentor boolean NOT NULL DEFAULT false,
  is_admin boolean NOT NULL DEFAULT false,
  discord_role_ids text[] NOT NULL DEFAULT '{}'::text[],
  telegram_chat_ids text[] NOT NULL DEFAULT '{}'::text[],
  broadcast_discord_channel_id text,
  broadcast_telegram_chat_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id text NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_by text REFERENCES users(id) ON DELETE SET NULL,
  note text,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS role_sync_logs (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  role_id text REFERENCES roles(id) ON DELETE SET NULL,
  platform text NOT NULL,
  action text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  target_id text,
  message text NOT NULL,
  error_detail text,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS bot_jobs (
  id text PRIMARY KEY,
  type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  run_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_gamification_profiles (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  leaderboard_opt_in boolean NOT NULL DEFAULT true,
  bio text,
  last_notified_rank_level integer NOT NULL DEFAULT 1,
  notified_badge_ids text[] NOT NULL DEFAULT '{}'::text[],
  read_resource_ids text[] NOT NULL DEFAULT '{}'::text[],
  resource_read_dates jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trading_plans (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_type text NOT NULL,
  period_key text NOT NULL,
  asset_class text NOT NULL,
  symbol text NOT NULL,
  bias text NOT NULL,
  narrative text NOT NULL,
  key_levels text,
  invalidation text,
  execution_trigger text,
  charts jsonb NOT NULL DEFAULT '[]'::jsonb,
  parent_plan_id text,
  version integer NOT NULL DEFAULT 1,
  review_outcome text NOT NULL DEFAULT 'pending',
  review_notes text,
  after_charts jsonb NOT NULL DEFAULT '[]'::jsonb,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trading_plan_revisions (
  id text PRIMARY KEY,
  plan_id text NOT NULL REFERENCES trading_plans(id) ON DELETE CASCADE,
  version integer NOT NULL,
  reason text NOT NULL,
  previous_bias text NOT NULL,
  next_bias text NOT NULL,
  previous_key_levels text,
  next_key_levels text,
  previous_trigger text,
  next_trigger text,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS weekly_challenges (
  id text PRIMARY KEY,
  week_key text NOT NULL,
  slug text NOT NULL,
  title_id text NOT NULL,
  title_en text NOT NULL,
  description_id text NOT NULL,
  description_en text NOT NULL,
  rule_type text NOT NULL,
  target integer NOT NULL,
  difficulty text NOT NULL DEFAULT 'standard',
  reward_points integer NOT NULL DEFAULT 120,
  is_system boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS weekly_challenge_participants (
  challenge_id text NOT NULL REFERENCES weekly_challenges(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY (challenge_id, user_id)
);

CREATE TABLE IF NOT EXISTS trade_journals (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_class text NOT NULL,
  symbol text NOT NULL,
  direction text NOT NULL,
  entry_price double precision NOT NULL,
  stop_loss double precision,
  take_profit double precision,
  exit_price double precision,
  risk_amount double precision,
  net_pnl double precision,
  fees double precision,
  r_multiple double precision,
  currency text NOT NULL DEFAULT 'USD',
  opened_at timestamptz NOT NULL,
  closed_at timestamptz,
  setup_tags text[] NOT NULL DEFAULT '{}'::text[],
  emotion text,
  notes text,
  metadata jsonb NOT NULL,
  review_status text NOT NULL DEFAULT 'private',
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trade_journal_charts (
  id text PRIMARY KEY,
  journal_id text NOT NULL REFERENCES trade_journals(id) ON DELETE CASCADE,
  timeframe text NOT NULL,
  custom_timeframe text,
  phase text NOT NULL DEFAULT 'htf',
  image_url text NOT NULL,
  thumb_url text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  size_bytes integer NOT NULL,
  caption text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trade_reviews (
  id text PRIMARY KEY,
  journal_id text NOT NULL REFERENCES trade_journals(id) ON DELETE CASCADE,
  mentor_id text REFERENCES users(id) ON DELETE SET NULL,
  feedback_markdown text NOT NULL,
  discipline_score integer NOT NULL,
  mistake_tags text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resources (
  id text PRIMARY KEY,
  title text NOT NULL,
  summary text,
  type text NOT NULL,
  category text NOT NULL,
  asset_class text,
  content_markdown text,
  external_url text,
  file_url text,
  allowed_role_ids text[] NOT NULL DEFAULT '{}'::text[],
  is_published boolean NOT NULL DEFAULT true,
  announced_at timestamptz,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS live_sessions (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text,
  mentor_name text NOT NULL,
  asset_class text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  platform text NOT NULL DEFAULT 'discord_stage',
  join_url text NOT NULL,
  recording_url text,
  allowed_role_ids text[] NOT NULL DEFAULT '{}'::text[],
  reminder_1h_sent_at timestamptz,
  reminder_start_sent_at timestamptz,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS telegram_reminders (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE CASCADE,
  chat_id text NOT NULL,
  thread_id integer,
  is_community boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true,
  hour_wib integer NOT NULL DEFAULT 20,
  last_sent_day_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS telegram_scheduler_settings (
  id text PRIMARY KEY,
  target_chat_id text,
  target_thread_id integer,
  weekly_report_enabled boolean NOT NULL DEFAULT true,
  weekly_report_day integer NOT NULL DEFAULT 0,
  weekly_report_hour_wib integer NOT NULL DEFAULT 20,
  challenge_announce_enabled boolean NOT NULL DEFAULT true,
  challenge_announce_hour_wib integer NOT NULL DEFAULT 8,
  news_alert_enabled boolean NOT NULL DEFAULT true,
  news_alert_minutes_before integer NOT NULL DEFAULT 30,
  news_alert_currencies text[] NOT NULL DEFAULT ARRAY['USD','EUR','GBP','JPY','AUD','CAD']::text[],
  daily_reminder_enabled boolean NOT NULL DEFAULT true,
  updated_by text REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS telegram_scheduler_runs (
  run_key text PRIMARY KEY,
  job_type text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  meta jsonb
);

CREATE TABLE IF NOT EXISTS watch_snapshots (
  key text PRIMARY KEY,
  category text NOT NULL,
  symbol text,
  as_of_utc text,
  source_ts_utc text,
  payload_json jsonb NOT NULL,
  payload_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_series_meta (
  series_id text PRIMARY KEY,
  name text NOT NULL,
  block text NOT NULL,
  tier integer NOT NULL DEFAULT 2,
  unit text NOT NULL,
  value_format text NOT NULL,
  freq text NOT NULL,
  primary_source text NOT NULL,
  expected_start text,
  meta_json jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_series_history (
  series_id text NOT NULL,
  ts text NOT NULL,
  vintage_ts text NOT NULL DEFAULT 'realtime',
  value double precision NOT NULL,
  source text NOT NULL,
  fetched_at text,
  release_ts text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (series_id, ts, vintage_ts)
);

CREATE TABLE IF NOT EXISTS watch_domain_raw (
  domain text NOT NULL,
  entity_key text NOT NULL,
  record_ts text NOT NULL,
  sub_key text NOT NULL DEFAULT '',
  source text NOT NULL,
  fetched_at text,
  payload_json jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (domain, entity_key, record_ts, sub_key)
);

CREATE TABLE IF NOT EXISTS watch_news_intel (
  news_id text PRIMARY KEY,
  published_at text NOT NULL,
  source text NOT NULL,
  title text NOT NULL,
  url text,
  assets_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  sentiment_score double precision,
  impact_level text,
  summary text,
  dimensions_json jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_sync_state (
  stream_key text PRIMARY KEY,
  last_sync_utc text NOT NULL,
  source_ts_utc text,
  rows_upserted integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'ok',
  detail text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_user_preferences (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  watchlist_json jsonb NOT NULL DEFAULT '["XAUUSD","XAGUSD","EURUSD","BTCUSD","ETHUSD","CL1"]'::jsonb,
  cfd_offsets_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  ui_mode text NOT NULL DEFAULT 'beginner',
  timezone text NOT NULL DEFAULT 'WIB',
  layout_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_alert_rules (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  rule_type text NOT NULL,
  symbol text,
  direction text NOT NULL DEFAULT 'above',
  threshold double precision,
  channel text NOT NULL DEFAULT 'in_app',
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_alert_history (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  symbol text,
  title text NOT NULL,
  detail text NOT NULL,
  delivered_channels jsonb NOT NULL DEFAULT '["in_app"]'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watch_api_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  prefix text NOT NULL,
  scopes jsonb NOT NULL DEFAULT '["quant:read"]'::jsonb,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS role_sync_logs_status_idx ON role_sync_logs (status, created_at);
CREATE INDEX IF NOT EXISTS bot_jobs_queue_idx ON bot_jobs (status, run_at);
CREATE INDEX IF NOT EXISTS trading_plans_user_period_idx ON trading_plans (user_id, period_type, period_key);
CREATE INDEX IF NOT EXISTS trading_plans_period_symbol_idx ON trading_plans (period_type, period_key, symbol);
CREATE INDEX IF NOT EXISTS trading_plan_revisions_plan_idx ON trading_plan_revisions (plan_id, version);
CREATE INDEX IF NOT EXISTS weekly_challenges_week_idx ON weekly_challenges (week_key, created_at);
CREATE INDEX IF NOT EXISTS trade_journals_user_idx ON trade_journals (user_id, opened_at);
CREATE INDEX IF NOT EXISTS trade_journals_review_idx ON trade_journals (review_status, submitted_at);
CREATE INDEX IF NOT EXISTS trade_journal_charts_journal_idx ON trade_journal_charts (journal_id, sort_order);
CREATE INDEX IF NOT EXISTS live_sessions_starts_idx ON live_sessions (starts_at);
CREATE INDEX IF NOT EXISTS telegram_reminders_hour_idx ON telegram_reminders (enabled, hour_wib);
CREATE INDEX IF NOT EXISTS watch_snapshots_cat_sym_idx ON watch_snapshots (category, symbol);
CREATE INDEX IF NOT EXISTS watch_series_meta_block_idx ON watch_series_meta (block, tier);
CREATE INDEX IF NOT EXISTS watch_series_history_sid_ts_idx ON watch_series_history (series_id, ts);
CREATE INDEX IF NOT EXISTS watch_domain_raw_lookup_idx ON watch_domain_raw (domain, entity_key, record_ts);
CREATE INDEX IF NOT EXISTS watch_news_intel_pub_idx ON watch_news_intel (published_at);
CREATE INDEX IF NOT EXISTS watch_alert_rules_user_idx ON watch_alert_rules (user_id, enabled);
CREATE INDEX IF NOT EXISTS watch_alert_history_user_created_idx ON watch_alert_history (user_id, created_at);
CREATE INDEX IF NOT EXISTS watch_alert_history_type_created_idx ON watch_alert_history (event_type, created_at);
CREATE INDEX IF NOT EXISTS watch_api_tokens_user_idx ON watch_api_tokens (user_id, created_at);
