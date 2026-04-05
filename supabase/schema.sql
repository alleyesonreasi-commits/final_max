-- ══════════════════════════════════════════════════════════════════════
-- NutriNext / ParivarSehat AI — Supabase Database Schema
-- Run this in Supabase Dashboard → SQL Editor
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
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────────────
alter table families enable row level security;
alter table family_members enable row level security;

-- families policies
create policy "families_select" on families for select using (auth.uid() = user_id);
create policy "families_insert" on families for insert with check (auth.uid() = user_id);
create policy "families_update" on families for update using (auth.uid() = user_id);
create policy "families_delete" on families for delete using (auth.uid() = user_id);

-- family_members policies
create policy "members_select" on family_members for select
  using (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
create policy "members_insert" on family_members for insert
  with check (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
create policy "members_update" on family_members for update
  using (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
create policy "members_delete" on family_members for delete
  using (exists (select 1 from families where families.id = family_members.family_id and families.user_id = auth.uid()));
