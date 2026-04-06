-- ══════════════════════════════════════════════════════════════════════
-- Migration: Add meal_plans and grocery_lists tables
-- Run this in Supabase Dashboard → SQL Editor
-- ══════════════════════════════════════════════════════════════════════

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

alter table meal_plans enable row level security;
alter table grocery_lists enable row level security;

create policy "meal_plans_select" on meal_plans for select using (auth.uid() = user_id);
create policy "meal_plans_insert" on meal_plans for insert with check (
  auth.uid() = user_id
  and exists (select 1 from families where families.id = meal_plans.family_id and families.user_id = auth.uid())
);
create policy "meal_plans_update" on meal_plans for update using (auth.uid() = user_id);
create policy "meal_plans_delete" on meal_plans for delete using (auth.uid() = user_id);

create policy "grocery_lists_select" on grocery_lists for select using (auth.uid() = user_id);
create policy "grocery_lists_insert" on grocery_lists for insert with check (
  auth.uid() = user_id
  and exists (select 1 from meal_plans where meal_plans.id = grocery_lists.meal_plan_id and meal_plans.user_id = auth.uid())
);
create policy "grocery_lists_update" on grocery_lists for update using (auth.uid() = user_id);
create policy "grocery_lists_delete" on grocery_lists for delete using (auth.uid() = user_id);
