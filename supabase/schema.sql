-- ══════════════════════════════════════════════════════════════════════
-- NutriNext / ParivarSehat AI — Supabase Database Schema
-- Run this in Supabase Dashboard → SQL Editor
--
-- IMPORTANT: Run SQL files in this exact order:
--   1. schema.sql                          (this file — base tables)
--   2. migration_weekly_contexts_budgets.sql (weekly_contexts + monthly_budgets)
--   3. migration_meal_plans.sql             (meal_plans + grocery_lists + recepies)
--   4. migration_chat_messages.sql          (chat_messages for AI chat)
-- ══════════════════════════════════════════════════════════════════════

-- ── TABLE: families ──────────────────────────────────────────────────
create table if not exists families (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid references auth.users(id) on delete cascade not null unique,
  state_region              text not null,
  language_preference       text not null default 'English',
  household_dietary_baseline text not null,
  meals_per_day             text not null,
  cooking_skill_level       text not null,
  appliances                jsonb not null default '[]',
  pincode                   text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- ── TABLE: family_members ─────────────────────────────────────────────
create table if not exists family_members (
  id                        uuid primary key default gen_random_uuid(),
  family_id                 uuid references families(id) on delete cascade not null,
  name                      text not null,
  age                       integer not null,
  gender                    text not null,
  height_cm                 numeric,
  weight_kg                 numeric,
  activity_level            text not null,
  primary_goal              text not null,
  goal_pace                 text,
  health_conditions         jsonb not null default '[]',
  dietary_type              text not null,
  occasional_nonveg_days    jsonb not null default '[]',
  occasional_nonveg_types   jsonb not null default '[]',
  religious_cultural_rules  text not null default 'none',
  spice_tolerance           text not null,
  allergies                 jsonb not null default '[]',
  ingredient_dislikes       jsonb not null default '[]',
  fasting_baseline          text not null default 'no_fasting',
  fasting_days              jsonb not null default '[]',
  ekadashi                  boolean not null default false,
  festival_fasting_alerts   boolean not null default true,
  tiffin_needed             text not null default 'no',
  daily_calorie_target      numeric,
  medications               text not null default '',
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- ── TABLE: meal_plans ────────────────────────────────────────────────
create table if not exists meal_plans (
  id                        uuid primary key default gen_random_uuid(),
  family_id                 uuid references families(id) on delete cascade not null,
  user_id                   uuid references auth.users(id) on delete cascade not null,
  week_start                date,
  days                      jsonb not null default '[]',
  conflicts_resolved        jsonb not null default '[]',
  nutritional_summary       jsonb not null default '{}',
  harmony_score             numeric,
  harmony_score_breakdown   jsonb not null default '{}',
  member_calorie_targets    jsonb not null default '{}',
  weekly_context            jsonb not null default '{}',
  budget_input              jsonb not null default '{}',
  generation_status         text not null default 'done',
  special_request           text,
  created_at                timestamptz not null default now()
);

-- ── TABLE: grocery_lists ────────────────────────────────────────────
create table if not exists grocery_lists (
  id                        uuid primary key default gen_random_uuid(),
  meal_plan_id              uuid references meal_plans(id) on delete cascade not null,
  family_id                 uuid references families(id) on delete cascade not null,
  user_id                   uuid references auth.users(id) on delete cascade not null,
  list_type                 text not null check (list_type in ('staples', 'perishables', 'buffer')),
  items                     jsonb not null default '[]',
  total_cost                numeric,
  created_at                timestamptz not null default now(),
  unique(meal_plan_id, list_type)
);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────────────
alter table families enable row level security;
alter table family_members enable row level security;
alter table meal_plans enable row level security;
alter table grocery_lists enable row level security;

-- families policies
create policy "families_select" on families for select using (auth.uid() = user_id);
create policy "families_insert" on families for insert with check (auth.uid() = user_id);
create policy "families_update" on families for update using (auth.uid() = user_id);
create policy "families_delete" on families for delete using (auth.uid() = user_id);

-- meal_plans policies
create policy "meal_plans_select" on meal_plans for select using (auth.uid() = user_id);
create policy "meal_plans_insert" on meal_plans for insert with check (
  auth.uid() = user_id
  and exists (select 1 from families where families.id = meal_plans.family_id and families.user_id = auth.uid())
);
create policy "meal_plans_update" on meal_plans for update using (auth.uid() = user_id);
create policy "meal_plans_delete" on meal_plans for delete using (auth.uid() = user_id);

-- grocery_lists policies
create policy "grocery_lists_select" on grocery_lists for select using (auth.uid() = user_id);
create policy "grocery_lists_insert" on grocery_lists for insert with check (
  auth.uid() = user_id
  and exists (select 1 from meal_plans where meal_plans.id = grocery_lists.meal_plan_id and meal_plans.user_id = auth.uid())
);
create policy "grocery_lists_update" on grocery_lists for update using (auth.uid() = user_id);
create policy "grocery_lists_delete" on grocery_lists for delete using (auth.uid() = user_id);

-- family_members policies
create policy "members_select" on family_members for select
  using (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
create policy "members_insert" on family_members for insert
  with check (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
create policy "members_update" on family_members for update
  using (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
create policy "members_delete" on family_members for delete
  using (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
