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
  drive_date        date NOT NULL,
  start_time        time NOT NULL,
  end_time          time,
  eligibility       text,
  salary            text,
  skills            text[] NOT NULL DEFAULT '{}',
  documents         text[] NOT NULL DEFAULT '{}',
  role_type         text CHECK (role_type IN ('it', 'nonit', 'voice', 'finance')),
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
  CHECK (end_time IS NULL OR end_time > start_time)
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

-- "Delete My Data": deleting the users row cascades to user_applications,
-- resume_credits, payments and submissions.  DELETE FROM users WHERE id = $1;
