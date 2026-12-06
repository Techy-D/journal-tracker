-- 001_initial_schema.sql
-- Journal Tracker: initial tables, indexes and Row Level Security (RLS).
-- Run this once in the Supabase SQL Editor.

-- ---------------------------------------------------------------------
-- Helper: keep updated_at current whenever a row is updated
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- journal_entries
-- ---------------------------------------------------------------------
create table public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null,
  content     text not null default '',
  entry_date  date not null default current_date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint journal_entries_title_not_blank
    check (char_length(btrim(title)) between 1 and 200)
);

create index journal_entries_user_date_idx
  on public.journal_entries (user_id, entry_date desc);

create trigger journal_entries_set_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- habits
-- ---------------------------------------------------------------------
create table public.habits (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  name         text not null,
  description  text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint habits_name_not_blank
    check (char_length(btrim(name)) between 1 and 100),

  -- Lets habit_logs point at (habit id + owner) together. See habit_logs below.
  constraint habits_id_user_id_key unique (id, user_id)
);

create index habits_user_active_idx
  on public.habits (user_id, is_active);

create trigger habits_set_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- habit_logs (one row per habit per day)
-- ---------------------------------------------------------------------
create table public.habit_logs (
  id          uuid primary key default gen_random_uuid(),
  habit_id    uuid not null,
  user_id     uuid not null references auth.users (id) on delete cascade,
  log_date    date not null default current_date,
  completed   boolean not null default true,
  created_at  timestamptz not null default now(),

  -- One log per habit per day (this also creates an index for habit lookups).
  constraint habit_logs_habit_date_key unique (habit_id, log_date),

  -- Composite foreign key: the habit must exist AND belong to the same user_id.
  -- This makes it impossible to log against someone else's habit.
  constraint habit_logs_habit_owner_fkey
    foreign key (habit_id, user_id)
    references public.habits (id, user_id)
    on delete cascade
);

create index habit_logs_user_date_idx
  on public.habit_logs (user_id, log_date desc);

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.journal_entries enable row level security;
alter table public.habits          enable row level security;
alter table public.habit_logs      enable row level security;

grant select, insert, update, delete
  on public.journal_entries, public.habits, public.habit_logs
  to authenticated;

-- journal_entries policies
create policy "Users can view their own journal entries"
  on public.journal_entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own journal entries"
  on public.journal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own journal entries"
  on public.journal_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own journal entries"
  on public.journal_entries for delete to authenticated
  using ((select auth.uid()) = user_id);

-- habits policies
create policy "Users can view their own habits"
  on public.habits for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own habits"
  on public.habits for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own habits"
  on public.habits for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own habits"
  on public.habits for delete to authenticated
  using ((select auth.uid()) = user_id);

-- habit_logs policies
create policy "Users can view their own habit logs"
  on public.habit_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own habit logs"
  on public.habit_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own habit logs"
  on public.habit_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own habit logs"
  on public.habit_logs for delete to authenticated
  using ((select auth.uid()) = user_id);