-- ══════════════════════════════════════════════════════════════════════
-- Migration: Add monthly_budgets and weekly_contexts tables
-- Run this in Supabase Dashboard → SQL Editor
-- ══════════════════════════════════════════════════════════════════════

create table if not exists monthly_budgets (
  id                      uuid primary key default gen_random_uuid(),
  family_id               uuid references families(id) on delete cascade not null,
  month_year              text not null,
  total_monthly_budget    numeric not null default 0,
  staples_budget          numeric not null default 0,
  perishables_budget      numeric not null default 0,
  buffer_budget           numeric not null default 0,
  daily_perishable_limit  numeric not null default 0,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique(family_id, month_year)
);

create table if not exists weekly_contexts (
  id                      uuid primary key default gen_random_uuid(),
  family_id               uuid references families(id) on delete cascade not null,
  week_start              date not null,
  eating_out              text default 'none',
  weekday_cooking_time    text default 'no_limit',
  weekend_cooking_time    text default 'no_preference',
  weekly_budget_override  numeric,
  special_request         text,
  member_contexts         jsonb not null default '[]',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique(family_id, week_start)
);

alter table monthly_budgets enable row level security;
alter table weekly_contexts enable row level security;

create policy "monthly_budgets_select" on monthly_budgets for select using (
  exists (select 1 from families where families.id = monthly_budgets.family_id and families.user_id = auth.uid())
);
create policy "monthly_budgets_insert" on monthly_budgets for insert with check (
  exists (select 1 from families where families.id = monthly_budgets.family_id and families.user_id = auth.uid())
);
create policy "monthly_budgets_update" on monthly_budgets for update using (
  exists (select 1 from families where families.id = monthly_budgets.family_id and families.user_id = auth.uid())
);

create policy "weekly_contexts_select" on weekly_contexts for select using (
  exists (select 1 from families where families.id = weekly_contexts.family_id and families.user_id = auth.uid())
);
create policy "weekly_contexts_insert" on weekly_contexts for insert with check (
  exists (select 1 from families where families.id = weekly_contexts.family_id and families.user_id = auth.uid())
);
create policy "weekly_contexts_update" on weekly_contexts for update using (
  exists (select 1 from families where families.id = weekly_contexts.family_id and families.user_id = auth.uid())
);
