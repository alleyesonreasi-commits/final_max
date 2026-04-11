-- ══════════════════════════════════════════════════════════════════════
-- NutriNext — Schema Consolidation / Conflict Resolution
-- Run this in Supabase Dashboard → SQL Editor
-- Safe to run multiple times (uses IF NOT EXISTS / IF EXISTS guards)
-- ══════════════════════════════════════════════════════════════════════

-- ── FIX 1: chat_messages ────────────────────────────────────────────
-- Ensures the table has both the family_id + language_code columns
-- (from migration_chat_messages.sql) regardless of which migration ran first.

ALTER TABLE IF EXISTS chat_messages
  ADD COLUMN IF NOT EXISTS family_id uuid REFERENCES families(id) ON DELETE CASCADE;

ALTER TABLE IF EXISTS chat_messages
  ADD COLUMN IF NOT EXISTS language_code text NOT NULL DEFAULT 'en-IN';

-- Index for efficient per-family message lookup
CREATE INDEX IF NOT EXISTS idx_chat_messages_family
  ON chat_messages(family_id, created_at DESC);

-- ── FIX 2: pantry_items ─────────────────────────────────────────────
-- Merges both versions of pantry_items into a single schema.
-- migration_flask_tables.sql uses: freshness, detected_via
-- migration_pantry_items.sql uses: user_id, is_available, added_at

ALTER TABLE IF EXISTS pantry_items
  ADD COLUMN IF NOT EXISTS freshness text DEFAULT 'unknown';

ALTER TABLE IF EXISTS pantry_items
  ADD COLUMN IF NOT EXISTS detected_via text DEFAULT 'manual';

ALTER TABLE IF EXISTS pantry_items
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE IF EXISTS pantry_items
  ADD COLUMN IF NOT EXISTS is_available boolean DEFAULT true;

-- ── FIX 3: meal_feedback — ensure columns from G9 migration exist ───
-- (Duplicate of migration_g9_feedback_columns.sql for convenience)

ALTER TABLE IF EXISTS meal_feedback
  ADD COLUMN IF NOT EXISTS day_name text DEFAULT '';

ALTER TABLE IF EXISTS meal_feedback
  ADD COLUMN IF NOT EXISTS recipe_name text DEFAULT '';

ALTER TABLE IF EXISTS meal_feedback
  ADD COLUMN IF NOT EXISTS feedback_tags jsonb DEFAULT '[]'::jsonb;
