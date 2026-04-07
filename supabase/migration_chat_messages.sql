-- ══════════════════════════════════════════════════════════════════════
-- NutriNext — Chat Messages Migration
-- Run this in Supabase Dashboard → SQL Editor AFTER schema.sql
-- ══════════════════════════════════════════════════════════════════════

-- ── TABLE: chat_messages ───────────────────────────────────────────
create table if not exists chat_messages (
  id              uuid primary key default gen_random_uuid(),
  family_id       uuid references families(id) on delete cascade not null,
  user_id         uuid references auth.users(id) on delete cascade not null,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null,
  language_code   text not null default 'en-IN',
  created_at      timestamptz not null default now()
);

create index if not exists idx_chat_messages_family on chat_messages(family_id, created_at desc);
create index if not exists idx_chat_messages_user on chat_messages(user_id);

-- ── ROW LEVEL SECURITY ─────────────────────────────────────────────
alter table chat_messages enable row level security;

create policy "chat_messages_select" on chat_messages for select
  using (auth.uid() = user_id);

create policy "chat_messages_insert" on chat_messages for insert
  with check (
    auth.uid() = user_id
    and exists (select 1 from families where families.id = chat_messages.family_id and families.user_id = auth.uid())
  );

create policy "chat_messages_delete" on chat_messages for delete
  using (auth.uid() = user_id);
