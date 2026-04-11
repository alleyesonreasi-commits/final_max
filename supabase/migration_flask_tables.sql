-- Migration: Additional tables required by Flask backend
-- Run AFTER schema.sql

-- ── TABLE: daily_consumption ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS daily_consumption (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id       uuid REFERENCES family_members(id) ON DELETE CASCADE NOT NULL,
  family_id       uuid REFERENCES families(id) ON DELETE CASCADE NOT NULL,
  meal_plan_id    uuid REFERENCES meal_plans(id) ON DELETE SET NULL,
  date            date NOT NULL DEFAULT CURRENT_DATE,
  slot            text NOT NULL,
  status          text NOT NULL DEFAULT 'planned',
  planned_recipe  text DEFAULT '',
  actual_food     text,
  planned_kcal    integer DEFAULT 0,
  actual_kcal     integer,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(member_id, date, slot)
);

ALTER TABLE daily_consumption ENABLE ROW LEVEL SECURITY;

CREATE POLICY "consumption_select" ON daily_consumption FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM family_members fm
    JOIN families f ON f.id = fm.family_id
    WHERE fm.id = daily_consumption.member_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "consumption_insert" ON daily_consumption FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM family_members fm
    JOIN families f ON f.id = fm.family_id
    WHERE fm.id = daily_consumption.member_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "consumption_update" ON daily_consumption FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM family_members fm
    JOIN families f ON f.id = fm.family_id
    WHERE fm.id = daily_consumption.member_id AND f.user_id = auth.uid()
  ));

-- ── TABLE: vrat_calendar ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vrat_calendar (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id       uuid REFERENCES family_members(id) ON DELETE CASCADE NOT NULL,
  vrat_type       text NOT NULL,
  start_date      date NOT NULL,
  end_date        date NOT NULL,
  notes           text DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE vrat_calendar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vrat_select" ON vrat_calendar FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM family_members fm
    JOIN families f ON f.id = fm.family_id
    WHERE fm.id = vrat_calendar.member_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "vrat_insert" ON vrat_calendar FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM family_members fm
    JOIN families f ON f.id = fm.family_id
    WHERE fm.id = vrat_calendar.member_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "vrat_delete" ON vrat_calendar FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM family_members fm
    JOIN families f ON f.id = fm.family_id
    WHERE fm.id = vrat_calendar.member_id AND f.user_id = auth.uid()
  ));

-- ── TABLE: pantry_items ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pantry_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id       uuid REFERENCES families(id) ON DELETE CASCADE NOT NULL,
  item_name       text NOT NULL,
  quantity        text DEFAULT '',
  category        text DEFAULT 'other',
  freshness       text DEFAULT 'unknown',
  detected_via    text DEFAULT 'manual',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(family_id, item_name)
);

ALTER TABLE pantry_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pantry_select" ON pantry_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM families f WHERE f.id = pantry_items.family_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "pantry_insert" ON pantry_items FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM families f WHERE f.id = pantry_items.family_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "pantry_update" ON pantry_items FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM families f WHERE f.id = pantry_items.family_id AND f.user_id = auth.uid()
  ));

CREATE POLICY "pantry_delete" ON pantry_items FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM families f WHERE f.id = pantry_items.family_id AND f.user_id = auth.uid()
  ));

-- ── TABLE: chat_messages ────────────────────────────────────────────
-- Uses family_id + language_code schema (consistent with migration_chat_messages.sql)
CREATE TABLE IF NOT EXISTS chat_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id       uuid REFERENCES families(id) ON DELETE CASCADE NOT NULL,
  user_id         uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role            text NOT NULL CHECK (role IN ('user', 'assistant')),
  content         text NOT NULL,
  language_code   text NOT NULL DEFAULT 'en-IN',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_family ON chat_messages(family_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON chat_messages(user_id);

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "chat_select" ON chat_messages FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "chat_insert" ON chat_messages FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM families WHERE families.id = chat_messages.family_id AND families.user_id = auth.uid())
  );

CREATE POLICY "chat_delete" ON chat_messages FOR DELETE
  USING (auth.uid() = user_id);
