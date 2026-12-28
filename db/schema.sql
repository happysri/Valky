-- Valky database schema (PostgreSQL 13 or newer; uses the built-in gen_random_uuid()).
-- Apply to a NEW database with:  psql "$DATABASE_URL" -f db/schema.sql
-- Re-running is harmless, but CREATE TABLE IF NOT EXISTS does not alter tables that
-- already exist: if you applied an earlier version, drop the database first.

-- ---------------------------------------------------------------------------
-- users: one row per account.
-- password_hash is used by the built-in email + password sign-in.
-- auth_sub is reserved for an external identity provider (e.g. Amazon Cognito).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email            text NOT NULL UNIQUE,          -- always stored lower-case
  password_hash    text,
  auth_sub         text UNIQUE,
  phone            text,
  full_name        text,
  city             text NOT NULL DEFAULT 'Hyderabad',
  preferred_areas  text[] NOT NULL DEFAULT '{}',
  -- Resume as JSON (same shape as the in-app resume builder) and the skills pulled from it.
  resume           jsonb,
  skills           text[] NOT NULL DEFAULT '{}',
  -- Saved walk-ins and application statuses as the app holds them. Move to
  -- user_applications once the app reads walk-ins from this database.
  client_state     jsonb,
  -- Placement Pass (₹99).
  pass_active      boolean NOT NULL DEFAULT false,
  -- DPDP Act 2023: record whether and when consent was given or withdrawn.
  consent_given    boolean NOT NULL DEFAULT false,
  consent_at       timestamptz,
  consent_version  text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- walkins: interview drives. Rows arrive from the ingestion endpoint or the
-- admin paste tool (unverified unless the admin says otherwise) or from an
-- approved recruiter submission (verified, direct).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS walkins (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company           text NOT NULL,
  role              text NOT NULL,
  city              text NOT NULL DEFAULT 'Hyderabad',
  area              text NOT NULL,
  landmark          text,
  venue             text,
  lat               double precision CHECK (lat BETWEEN -90 AND 90),
  lng               double precision CHECK (lng BETWEEN -180 AND 180),
  -- First day. end_date is set only for a multi-day drive (at most 3 days in all).
  drive_date        date NOT NULL,
  end_date          date,
  start_time        time NOT NULL,
  end_time          time,
  eligibility       text,
  salary            text,
  skills            text[] NOT NULL DEFAULT '{}',
  documents         text[] NOT NULL DEFAULT '{}',
  role_type         text CHECK (role_type IN ('it', 'nonit', 'voice', 'finance', 'core')),
  -- 'direct' = hosted by the employer, 'drive' = verified hiring drive, NULL = not verified.
  source_type       text CHECK (source_type IN ('direct', 'drive')),
  verified          boolean NOT NULL DEFAULT false,
  it_park           boolean NOT NULL DEFAULT false,
  crowd_status      text NOT NULL DEFAULT 'active' CHECK (crowd_status IN ('active', 'heavy', 'closed')),
  crowd_updated_at  timestamptz,
  -- Where the row came from, e.g. 'telegram:hyd_walkins', 'admin:paste', 'recruiter:acme.com'.
  ingest_source     text,
  source_url        text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time IS NULL OR end_time > start_time),
  CONSTRAINT walkins_end_date_check CHECK (end_date IS NULL OR (end_date >= drive_date AND end_date <= drive_date + 2))
);

-- De-duplication: one drive per company + date + area, ignoring case and outer spaces.
-- Ingestion relies on this index (INSERT ... ON CONFLICT DO NOTHING).
CREATE UNIQUE INDEX IF NOT EXISTS walkins_dedupe_idx
  ON walkins (lower(btrim(company)), drive_date, lower(btrim(area)));

CREATE INDEX IF NOT EXISTS walkins_browse_idx ON walkins (city, drive_date, area);

-- ---------------------------------------------------------------------------
-- local_spots: print shops and budget food near interview venues.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS local_spots (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind           text NOT NULL CHECK (kind IN ('print', 'food')),
  name           text NOT NULL,
  city           text NOT NULL DEFAULT 'Hyderabad',
  area           text NOT NULL,
  lat            double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng            double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  opening_hours  text,
  -- print: rupees per B&W page. food: rupees for a typical meal.
  price          numeric(6, 2) NOT NULL CHECK (price >= 0),
  detail         text,
  verified       boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS local_spots_area_idx ON local_spots (city, area, kind);

-- ---------------------------------------------------------------------------
-- user_applications: a user's tracked drives and how far each one got.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_applications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  walkin_id   uuid NOT NULL REFERENCES walkins (id) ON DELETE CASCADE,
  status      text NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'attended', 'shortlisted')),
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, walkin_id)
);

CREATE INDEX IF NOT EXISTS user_applications_walkin_idx ON user_applications (walkin_id);

-- ---------------------------------------------------------------------------
-- resume_credits: per-user balance of resume downloads. Every account starts with 1.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resume_credits (
  user_id        uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  balance        integer NOT NULL DEFAULT 1 CHECK (balance >= 0),
  lifetime_used  integer NOT NULL DEFAULT 0 CHECK (lifetime_used >= 0),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- payments: one row per Razorpay order. A row moves 'created' -> 'paid' exactly
-- once, and credits are granted in the same statement (see lib/server/accounts.ts).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  order_id      text NOT NULL UNIQUE,
  payment_id    text,
  plan          text NOT NULL CHECK (plan IN ('single', 'pass')),
  amount_paise  integer NOT NULL CHECK (amount_paise > 0),
  status        text NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  paid_at       timestamptz
);

-- ---------------------------------------------------------------------------
-- submissions: crowdsourced walk-ins awaiting admin review.
-- kind 'student': raw text and/or a poster; +1 resume credit when approved.
-- kind 'recruiter': structured drive in payload; published as a direct walk-in when approved.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS submissions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind            text NOT NULL CHECK (kind IN ('student', 'recruiter')),
  raw_text        text,
  poster          bytea,
  poster_type     text,
  payload         jsonb,
  official_email  text,
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  reviewed_at     timestamptz,
  CHECK (raw_text IS NOT NULL OR poster IS NOT NULL OR payload IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS submissions_queue_idx ON submissions (status, created_at);

-- ---------------------------------------------------------------------------
-- drive_feedback: structured post-interview feedback. Fixed option keys only,
-- plus one short filtered interview question. One row per user per drive; the
-- first row earns +1 resume credit (rewarded = false when the daily cap applied).
-- walkin_key is the listing identifier the app shows (walkins.id once the UI
-- reads listings from this database).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS drive_feedback (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  walkin_key  text NOT NULL CHECK (walkin_key ~ '^[A-Za-z0-9_-]{1,64}$'),
  reality     text[] NOT NULL DEFAULT '{}',
  rounds      text[] NOT NULL DEFAULT '{}',
  question    text CHECK (question IS NULL OR char_length(question) <= 150),
  -- Which day of a multi-day drive the user attended (always 1 for a one-day drive).
  -- Set by the server from the calendar, so Day 1 reports can brief Day 2 and Day 3.
  drive_day   smallint NOT NULL DEFAULT 1 CHECK (drive_day BETWEEN 1 AND 3),
  rewarded    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, walkin_key)
);

CREATE INDEX IF NOT EXISTS drive_feedback_drive_idx ON drive_feedback (walkin_key, created_at DESC);

-- Multi-day drives: databases created before these columns existed get them here.
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS end_date date;
ALTER TABLE walkins DROP CONSTRAINT IF EXISTS walkins_end_date_check;
ALTER TABLE walkins ADD CONSTRAINT walkins_end_date_check CHECK (end_date IS NULL OR (end_date >= drive_date AND end_date <= drive_date + 2));
ALTER TABLE drive_feedback ADD COLUMN IF NOT EXISTS drive_day smallint NOT NULL DEFAULT 1 CHECK (drive_day BETWEEN 1 AND 3);

-- Databases created before 'core' existed keep the old check; replace it.
ALTER TABLE walkins DROP CONSTRAINT IF EXISTS walkins_role_type_check;
ALTER TABLE walkins ADD CONSTRAINT walkins_role_type_check CHECK (role_type IN ('it', 'nonit', 'voice', 'finance', 'core'));

-- Community contributions: who added which drive from a post found elsewhere
-- (walkins.ingest_source = 'community'), the post as pasted (for moderation) and
-- whether it earned the +1 credit. Rows in walkins added this way are unverified.
CREATE TABLE IF NOT EXISTS community_adds (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  walkin_id   uuid NOT NULL REFERENCES walkins (id) ON DELETE CASCADE,
  source_text text CHECK (source_text IS NULL OR char_length(source_text) <= 6000),
  rewarded    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (walkin_id)
);

CREATE INDEX IF NOT EXISTS community_adds_user_idx ON community_adds (user_id, created_at DESC);

-- Live gate reports. kind 'closed': "gate closed / slots full". kind 'open': "I'm here, still open",
-- which clears a standing alert. An alert is derived, never stored: it exists while 3 distinct
-- users have 'closed' reports within 45 minutes of each other and no later 'open' report.
-- near: true when a shared location was checked against the venue, NULL when none was shared.
-- Coordinates are never stored.
CREATE TABLE IF NOT EXISTS gate_reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  walkin_key  text NOT NULL CHECK (walkin_key ~ '^[A-Za-z0-9_-]{1,64}$'),
  kind        text NOT NULL CHECK (kind IN ('closed', 'open')),
  near        boolean,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS gate_reports_time_idx ON gate_reports (created_at);
CREATE INDEX IF NOT EXISTS gate_reports_user_idx ON gate_reports (user_id, walkin_key, created_at DESC);

-- Refer & earn. ref_code is a random 8-character code (not the user id), created the first
-- time the user opens their referral card. A referrals row is written at sign-up when the
-- new account came through an invite link; it is paid out once, when that account first
-- has a real resume: 'rewarded' = both got +1 credit, 'capped' = the friend got +1 but the
-- referrer had reached the daily or lifetime cap (see lib/referral.ts).
ALTER TABLE users ADD COLUMN IF NOT EXISTS ref_code text UNIQUE CHECK (ref_code ~ '^[A-HJ-NP-Z2-9]{8}$');

CREATE TABLE IF NOT EXISTS referrals (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id  uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Set to NULL when the invited account is deleted: the row then holds no link to that person,
  -- but still counts towards the referrer's caps (so deleting accounts cannot reset them).
  referred_id  uuid UNIQUE REFERENCES users (id) ON DELETE SET NULL,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'rewarded', 'capped')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  settled_at   timestamptz,
  CHECK (referrer_id <> referred_id)
);

CREATE INDEX IF NOT EXISTS referrals_referrer_idx ON referrals (referrer_id, status);

-- "Delete My Data": deleting the users row cascades to user_applications,
-- resume_credits, payments, submissions, drive_feedback, gate_reports, community_adds and the
-- referrals they made (a referral that invited them is kept without their id)
-- (the drives they added stay listed, without a link to them).  DELETE FROM users WHERE id = $1;

-- ---------------------------------------------------------------------------
-- Moderation. Every scraped or community-pasted drive starts 'pending' and is shown to
-- students only once the admin approves it (/admin/queue).
--   pending      waiting for review
--   approved     listed publicly; verified_at is when the admin last confirmed it
--   rejected     refused or flagged as a scam; kept so the same post cannot come back
--   quarantined  the post mentions a fee, deposit or training charge; never listed
-- fee_flag stays true on any row whose text asked candidates for money.
-- gate_cutoff is the last entry time the admin confirmed (defaults to end_time on approval).
-- ---------------------------------------------------------------------------
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending';
ALTER TABLE walkins DROP CONSTRAINT IF EXISTS walkins_status_check;
ALTER TABLE walkins ADD CONSTRAINT walkins_status_check CHECK (status IN ('pending', 'approved', 'rejected', 'quarantined'));
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS fee_flag boolean NOT NULL DEFAULT false;
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS parse_hash text;
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS source_text text;
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS verified_at timestamptz;
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS gate_cutoff time;
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS review_note text;

CREATE INDEX IF NOT EXISTS walkins_queue_idx ON walkins (status, created_at);

-- AI parse cache. parse_hash is the SHA-256 of the normalised post (see lib/server/parsehash.ts).
--   kind 'post': result holds the structured drive, returned again without calling the AI.
--   kind 'seen': a post the scraper already sent through the AI (result is NULL).
CREATE TABLE IF NOT EXISTS parse_cache (
  parse_hash  text PRIMARY KEY CHECK (parse_hash ~ '^[0-9a-f]{64}$'),
  kind        text NOT NULL CHECK (kind IN ('post', 'seen')),
  result      jsonb,
  hits        integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Daily AI allowance. subject is 'u:<user id>' for a signed-in user, otherwise 'a:<keyed hash
-- of the network address>' (the address itself is never stored). day is the India date.
CREATE TABLE IF NOT EXISTS ai_usage (
  subject  text NOT NULL,
  kind     text NOT NULL CHECK (kind IN ('parse', 'review')),
  day      date NOT NULL,
  used     integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  PRIMARY KEY (subject, kind, day)
);

-- One-time sign-in codes sent by SMS. One live code per mobile number; the code itself is never
-- stored, only a keyed hash. Rows are removed when a code is used and replaced when a new one is sent.
CREATE TABLE IF NOT EXISTS otp_codes (
  phone        text PRIMARY KEY CHECK (phone ~ '^\+91[6-9][0-9]{9}$'),
  code_hash    text NOT NULL,
  expires_at   timestamptz NOT NULL,
  attempts     integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  -- Sends in the current hour, to cap SMS cost and stop a number being flooded.
  sent_count   integer NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL DEFAULT now(),
  sent_at      timestamptz NOT NULL DEFAULT now()
);

-- Set the first time the number's owner signs in with a code.
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

-- ---------------------------------------------------------------------------
-- Reports against a listing. The reason is one of a fixed set (no free text, so a report
-- cannot carry a defamatory sentence). One row per user per drive. A drive is held back
-- from the public feed while 3 distinct users have reported it since the last admin
-- review; the admin then dismisses the reports or removes the listing.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS drive_reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  walkin_key  text NOT NULL CHECK (walkin_key ~ '^[A-Za-z0-9_-]{1,64}$'),
  reason      text NOT NULL CHECK (reason IN ('asked_fee', 'wrong_venue', 'not_happening', 'not_company')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, walkin_key)
);
CREATE INDEX IF NOT EXISTS drive_reports_key_idx ON drive_reports (walkin_key, created_at DESC);

-- The admin's last decision on a reported listing. 'dismissed': earlier reports no longer
-- count. 'removed': the listing stays out of the feed.
CREATE TABLE IF NOT EXISTS drive_report_reviews (
  walkin_key  text PRIMARY KEY CHECK (walkin_key ~ '^[A-Za-z0-9_-]{1,64}$'),
  decision    text NOT NULL CHECK (decision IN ('dismissed', 'removed')),
  decided_at  timestamptz NOT NULL DEFAULT now()
);

-- How the admin checked a drive before approving it (see lib/verify.ts). Shown to students
-- beside the verified date. NULL on drives approved before this column existed.
ALTER TABLE walkins ADD COLUMN IF NOT EXISTS verify_method text;
ALTER TABLE walkins DROP CONSTRAINT IF EXISTS walkins_verify_method_check;
ALTER TABLE walkins ADD CONSTRAINT walkins_verify_method_check CHECK (verify_method IS NULL OR verify_method IN ('careers_page', 'hr_call', 'company_email', 'at_venue'));
