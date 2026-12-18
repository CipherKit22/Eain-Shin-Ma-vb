-- ============================================================================
-- AMoe-အမိုး — Complete Supabase PostgreSQL Schema (Fresh Install)
-- Run this entire script in your Supabase project's SQL Editor.
-- ============================================================================

-- Optional: Uncomment the lines below ONLY if you want to wipe existing tables
-- and rebuild the entire database from scratch.
-- drop table if exists public.notifications cascade;
-- drop table if exists public.family_history cascade;
-- drop table if exists public.finance_budgets cascade;
-- drop table if exists public.finance_entries cascade;
-- drop table if exists public.exchange_requests cascade;
-- drop table if exists public.smart_suggestions cascade;
-- drop table if exists public.household_tasks cascade;
-- drop table if exists public.forum_comments cascade;
-- drop table if exists public.forum_posts cascade;
-- drop table if exists public.direct_messages cascade;
-- drop table if exists public.family_members cascade;

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Family Members & Mother Accounts
create table if not exists public.family_members (
  id text primary key default ('member-' || replace(gen_random_uuid()::text, '-', '')),
  household_id text,
  auth_user_id text,
  login_id text,
  system_role text not null default 'member' check (system_role in ('admin', 'mother', 'member')),
  name text not null check (char_length(trim(name)) between 1 and 100),
  role_label text not null default 'Member' check (char_length(trim(role_label)) between 1 and 60),
  occupation_role text not null default 'other',
  available_slots jsonb not null default '[]'::jsonb,
  handle text not null check (char_length(trim(handle)) between 1 and 60),
  avatar_key text not null default 'thiri' check (avatar_key in ('thiri', 'maymay', 'koaung', 'maungmaung', 'hinn', 'anon')),
  availability text not null default 'available' check (availability in ('available', 'partially', 'busy', 'rest')),
  availability_label text not null default 'Available now',
  weekly_hours numeric(5, 2) not null default 0 check (weekly_hours >= 0),
  is_rest_day boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.family_members add column if not exists household_id text;
alter table public.family_members add column if not exists auth_user_id text;
alter table public.family_members add column if not exists login_id text;
alter table public.family_members add column if not exists system_role text not null default 'member';
alter table public.family_members add column if not exists role_label text not null default 'Member';
alter table public.family_members add column if not exists occupation_role text not null default 'other';
alter table public.family_members add column if not exists available_slots jsonb not null default '[]'::jsonb;

create index if not exists idx_family_members_household on public.family_members (household_id);
create index if not exists idx_family_members_system_role on public.family_members (system_role);
create unique index if not exists idx_family_members_login_id_unique
  on public.family_members (lower(login_id))
  where login_id is not null;

drop trigger if exists trg_family_members_updated_at on public.family_members;
create trigger trg_family_members_updated_at
before update on public.family_members
for each row execute function public.set_updated_at();

-- 2. Community Forum Posts (Mother & Admin)
create table if not exists public.forum_posts (
  id text primary key default ('post-' || replace(gen_random_uuid()::text, '-', '')),
  author_id text not null,
  author_name text not null check (char_length(trim(author_name)) between 1 and 100),
  author_handle text not null,
  avatar_key text not null default 'thiri',
  is_anonymous boolean not null default false,
  time_label text not null default 'ယခုလေးတင်',
  minutes_ago integer not null default 0 check (minutes_ago >= 0),
  category text not null check (category in ('cooking', 'parenting', 'household', 'finance', 'wellness', 'business')),
  category_label text not null,
  title text not null check (char_length(trim(title)) between 1 and 200),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  image text,
  image_alt text,
  tags text[] not null default '{}',
  likes integer not null default 0 check (likes >= 0),
  liked_by_me boolean not null default false,
  saved_by_me boolean not null default false,
  liked_by jsonb not null default '[]'::jsonb,
  saved_by jsonb not null default '[]'::jsonb,
  poll jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.forum_posts add column if not exists liked_by jsonb not null default '[]'::jsonb;
alter table public.forum_posts add column if not exists saved_by jsonb not null default '[]'::jsonb;

create index if not exists idx_forum_posts_category on public.forum_posts (category);
create index if not exists idx_forum_posts_author on public.forum_posts (author_id);
create index if not exists idx_forum_posts_created_at on public.forum_posts (created_at desc);

drop trigger if exists trg_forum_posts_updated_at on public.forum_posts;
create trigger trg_forum_posts_updated_at
before update on public.forum_posts
for each row execute function public.set_updated_at();

-- 3. Community Forum Comments
create table if not exists public.forum_comments (
  id text primary key default ('comment-' || replace(gen_random_uuid()::text, '-', '')),
  post_id text not null references public.forum_posts(id) on delete cascade,
  author_id text not null,
  author_name text not null check (char_length(trim(author_name)) between 1 and 100),
  avatar_key text not null default 'thiri',
  time_label text not null default 'ယခုလေးတင်',
  text text not null check (char_length(trim(text)) between 1 and 1500),
  created_at timestamptz not null default now()
);

create index if not exists idx_forum_comments_post_id on public.forum_comments (post_id, created_at asc);

-- 4. Household Tasks
create table if not exists public.household_tasks (
  id text primary key default ('task-' || replace(gen_random_uuid()::text, '-', '')),
  household_id text,
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check (category in ('Cleaning', 'Cooking', 'Laundry', 'Shopping')),
  priority text not null default 'Medium' check (priority in ('High Priority', 'Medium', 'Low')),
  status text not null default 'pending' check (status in ('pending', 'in-progress', 'completed')),
  time_label text not null default 'ဒီနေ့',
  duration_minutes integer not null default 20 check (duration_minutes between 5 and 300),
  assignee_id text not null references public.family_members(id) on delete cascade,
  day_of_week text not null default 'Mon' check (day_of_week in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  is_overdue boolean not null default false,
  completed_by_id text,
  completed_by_name text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.household_tasks add column if not exists household_id text;
alter table public.household_tasks add column if not exists completed_by_id text;
alter table public.household_tasks add column if not exists completed_by_name text;
alter table public.household_tasks add column if not exists completed_at timestamptz;

create index if not exists idx_household_tasks_status on public.household_tasks (status);
create index if not exists idx_household_tasks_assignee on public.household_tasks (assignee_id);
create index if not exists idx_household_tasks_household on public.household_tasks (household_id);

drop trigger if exists trg_household_tasks_updated_at on public.household_tasks;
create trigger trg_household_tasks_updated_at
before update on public.household_tasks
for each row execute function public.set_updated_at();

-- 5. Family Finance Entries (1-day summary, calendar date, note block, optional receipt image)
create table if not exists public.finance_entries (
  id text primary key default ('fin-' || replace(gen_random_uuid()::text, '-', '')),
  household_id text,
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check (category in ('Food', 'Utilities', 'Education', 'Savings', 'Household')),
  type text not null check (type in ('expense', 'income')),
  amount_mmk integer not null check (amount_mmk > 0),
  entry_date date not null default current_date,
  date_label text not null default 'ယနေ့',
  note text not null default '',
  image text,
  created_at timestamptz not null default now()
);

alter table public.finance_entries add column if not exists household_id text;
alter table public.finance_entries add column if not exists entry_date date not null default current_date;
alter table public.finance_entries alter column amount_mmk type bigint;
alter table public.finance_entries add column if not exists note text not null default '';
alter table public.finance_entries add column if not exists image text;

create index if not exists idx_finance_entries_created_at on public.finance_entries (created_at desc);
create index if not exists idx_finance_entries_entry_date on public.finance_entries (entry_date desc);
create index if not exists idx_finance_entries_household_date on public.finance_entries (household_id, entry_date desc, created_at desc);

-- 6. Monthly Budget Plans & Priority Preferences per Family
create table if not exists public.finance_budgets (
  household_id text primary key,
  monthly_budget_mmk bigint not null default 0 check (monthly_budget_mmk >= 0),
  priorities jsonb not null default '{"Food":"high","Utilities":"high","Education":"high","Household":"medium","Savings":"medium"}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.finance_budgets add column if not exists monthly_budget_mmk bigint not null default 0;
alter table public.finance_budgets alter column monthly_budget_mmk type bigint;
alter table public.finance_budgets add column if not exists priorities jsonb not null default '{"Food":"high","Utilities":"high","Education":"high","Household":"medium","Savings":"medium"}'::jsonb;
alter table public.finance_budgets add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_finance_budgets_updated_at on public.finance_budgets;
create trigger trg_finance_budgets_updated_at
before update on public.finance_budgets
for each row execute function public.set_updated_at();

-- 7. Family Activity History ("Who did what in their family")
create table if not exists public.family_history (
  id text primary key default ('hist-' || replace(gen_random_uuid()::text, '-', '')),
  household_id text,
  actor_id text not null,
  actor_name text not null check (char_length(trim(actor_name)) between 1 and 100),
  action_type text not null check (
    action_type in (
      'task_created',
      'task_started',
      'task_completed',
      'task_reopened',
      'task_deleted',
      'swap_requested',
      'swap_approved',
      'availability_updated',
      'member_added'
    )
  ),
  summary text not null check (char_length(trim(summary)) between 1 and 500),
  target_title text,
  created_at timestamptz not null default now()
);

create index if not exists idx_family_history_household_created on public.family_history (household_id, created_at desc);

-- 8. Notifications / Alerts
create table if not exists public.notifications (
  id text primary key default ('notif-' || replace(gen_random_uuid()::text, '-', '')),
  household_id text,
  title text not null check (char_length(trim(title)) between 1 and 200),
  body text not null check (char_length(trim(body)) between 1 and 1000),
  time_label text not null default 'ယခုလေးတင်',
  read boolean not null default false,
  target_view text not null default 'household' check (
    target_view in ('landing', 'community', 'household', 'history', 'finance', 'alerts', 'profile')
  ),
  created_at timestamptz not null default now()
);

alter table public.notifications add column if not exists household_id text;
update public.notifications set target_view = 'household' where target_view = 'smart';
alter table public.notifications drop constraint if exists notifications_target_view_check;
alter table public.notifications
  add constraint notifications_target_view_check
  check (target_view in ('landing', 'community', 'household', 'history', 'finance', 'alerts', 'profile'));

create index if not exists idx_notifications_household_created on public.notifications (household_id, created_at desc);

-- 9. Mom Kids Share Market (Mother & Admin Community Share)
create table if not exists public.market_items (
  id text primary key default ('market-' || replace(gen_random_uuid()::text, '-', '')),
  seller_id text not null,
  seller_name text not null check (char_length(trim(seller_name)) between 1 and 100),
  seller_handle text not null default '@mother',
  avatar_key text not null default 'thiri',
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null check (char_length(trim(description)) between 1 and 3000),
  category text not null default 'other' check (category in ('clothes', 'toys', 'gear', 'feeding', 'school', 'other')),
  condition text not null default 'second_hand' check (condition in ('new', 'like_new', 'second_hand', 'other')),
  condition_note text not null default '',
  status text not null default 'available' check (status in ('available', 'reserved', 'shared')),
  price_type text not null default 'free' check (price_type in ('free', 'custom', 'other')),
  price_mmk bigint not null default 0 check (price_mmk >= 0),
  price_note text not null default '',
  photos jsonb not null default '[]'::jsonb,
  contact_note text not null default '',
  location_label text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_market_items_status on public.market_items (status);
create index if not exists idx_market_items_created_at on public.market_items (created_at desc);
create index if not exists idx_market_items_seller on public.market_items (seller_id);

drop trigger if exists trg_market_items_updated_at on public.market_items;
create trigger trg_market_items_updated_at
before update on public.market_items
for each row execute function public.set_updated_at();

-- 10. Market Buyer-Seller Messages
create table if not exists public.market_messages (
  id text primary key default ('mmsg-' || replace(gen_random_uuid()::text, '-', '')),
  item_id text not null references public.market_items(id) on delete cascade,
  sender_id text not null,
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 100),
  sender_role text not null default 'buyer' check (sender_role in ('buyer', 'seller', 'admin')),
  avatar_key text not null default 'thiri',
  kind text not null default 'chat' check (kind in ('chat', 'buy_request')),
  payment_method text not null default '',
  text text not null check (char_length(trim(text)) between 1 and 1500),
  created_at timestamptz not null default now()
);

create index if not exists idx_market_messages_item_created on public.market_messages (item_id, created_at asc);

-- 11. Forum Post Reports
create table if not exists public.post_reports (
  id text primary key default ('report-' || replace(gen_random_uuid()::text, '-', '')),
  post_id text not null references public.forum_posts(id) on delete cascade,
  reporter_id text not null,
  reporter_name text not null check (char_length(trim(reporter_name)) between 1 and 100),
  reason text not null check (reason in ('violate', 'harmful', 'other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_post_reports_post_id on public.post_reports (post_id, created_at desc);
create index if not exists idx_post_reports_status on public.post_reports (status);

-- ============================================================================
-- Row Level Security (RLS)
-- Backend API routes enforce auth + household isolation using SUPABASE_SERVICE_ROLE_KEY,
-- and these policies also allow authenticated user-scoped requests when only ANON key is present.
-- ============================================================================
alter table public.family_members enable row level security;
drop policy if exists "family_members_authenticated_select" on public.family_members;
create policy "family_members_authenticated_select"
  on public.family_members
  for select
  to authenticated
  using (
    household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text)
    or auth_user_id = auth.uid()::text
  );
drop policy if exists "family_members_authenticated_write" on public.family_members;
create policy "family_members_authenticated_write"
  on public.family_members
  for all
  to authenticated
  using (
    household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text)
    or auth_user_id = auth.uid()::text
  )
  with check (
    household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text)
    or auth_user_id = auth.uid()::text
  );

alter table public.forum_posts enable row level security;
drop policy if exists "forum_posts_authenticated_all" on public.forum_posts;
create policy "forum_posts_authenticated_all"
  on public.forum_posts
  for all
  to authenticated
  using (true)
  with check (true);

alter table public.forum_comments enable row level security;
drop policy if exists "forum_comments_authenticated_all" on public.forum_comments;
create policy "forum_comments_authenticated_all"
  on public.forum_comments
  for all
  to authenticated
  using (true)
  with check (true);

alter table public.household_tasks enable row level security;
drop policy if exists "household_tasks_household_all" on public.household_tasks;
create policy "household_tasks_household_all"
  on public.household_tasks
  for all
  to authenticated
  using (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text))
  with check (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text));

alter table public.finance_entries enable row level security;
drop policy if exists "finance_entries_household_all" on public.finance_entries;
create policy "finance_entries_household_all"
  on public.finance_entries
  for all
  to authenticated
  using (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text))
  with check (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text));

alter table public.finance_budgets enable row level security;
drop policy if exists "finance_budgets_household_policy" on public.finance_budgets;
create policy "finance_budgets_household_policy"
  on public.finance_budgets
  for all
  to authenticated
  using (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text))
  with check (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text));

alter table public.family_history enable row level security;
drop policy if exists "family_history_household_all" on public.family_history;
create policy "family_history_household_all"
  on public.family_history
  for all
  to authenticated
  using (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text))
  with check (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text));

alter table public.notifications enable row level security;
drop policy if exists "notifications_household_all" on public.notifications;
create policy "notifications_household_all"
  on public.notifications
  for all
  to authenticated
  using (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text))
  with check (household_id = coalesce(auth.jwt()->'user_metadata'->>'householdId', auth.uid()::text));

alter table public.market_items enable row level security;
drop policy if exists "market_items_authenticated_all" on public.market_items;
create policy "market_items_authenticated_all"
  on public.market_items
  for all
  to authenticated
  using (true)
  with check (true);

alter table public.market_messages enable row level security;
drop policy if exists "market_messages_authenticated_all" on public.market_messages;
create policy "market_messages_authenticated_all"
  on public.market_messages
  for all
  to authenticated
  using (true)
  with check (true);

alter table public.post_reports enable row level security;
drop policy if exists "post_reports_authenticated_all" on public.post_reports;
create policy "post_reports_authenticated_all"
  on public.post_reports
  for all
  to authenticated
  using (true)
  with check (true);
