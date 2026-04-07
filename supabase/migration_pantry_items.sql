-- Pantry items table
create table if not exists pantry_items (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid references families(id) on delete cascade not null,
  user_id     uuid references auth.users(id) on delete cascade not null,
  item_name   text not null,
  quantity    text default '',
  category    text default 'other',
  is_available boolean default true,
  added_at    timestamptz default now()
);
alter table pantry_items enable row level security;
create policy "pantry_select" on pantry_items for select using (auth.uid() = user_id);
create policy "pantry_insert" on pantry_items for insert with check (auth.uid() = user_id);
create policy "pantry_update" on pantry_items for update using (auth.uid() = user_id);
create policy "pantry_delete" on pantry_items for delete using (auth.uid() = user_id);
