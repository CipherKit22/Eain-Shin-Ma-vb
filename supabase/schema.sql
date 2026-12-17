-- ============================================================================
-- Eain Shin Ma (အိမ်ရှင်မ) — Full Supabase PostgreSQL Schema
-- Run this entire script in your Supabase project's SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Family Members
create table if not exists public.family_members (
  id text primary key default ('member-' || replace(gen_random_uuid()::text, '-', '')),
  name text not null check (char_length(trim(name)) between 1 and 100),
  role_label text not null check (char_length(trim(role_label)) between 1 and 60),
  handle text not null check (char_length(trim(handle)) between 1 and 60),
  avatar_key text not null default 'thiri' check (avatar_key in ('thiri', 'maymay', 'koaung', 'maungmaung', 'hinn', 'anon')),
  availability text not null default 'available' check (availability in ('available', 'partially', 'busy', 'rest')),
  availability_label text not null default 'Available now',
  weekly_hours numeric(5, 2) not null default 0 check (weekly_hours >= 0),
  is_rest_day boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_family_members_updated_at on public.family_members;
create trigger trg_family_members_updated_at
before update on public.family_members
for each row execute function public.set_updated_at();

-- 2. Community Forum Posts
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
  poll jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_forum_posts_category on public.forum_posts (category);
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
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check (category in ('Cleaning', 'Cooking', 'Laundry', 'Shopping')),
  priority text not null default 'Medium' check (priority in ('High Priority', 'Medium', 'Low')),
  status text not null default 'pending' check (status in ('pending', 'in-progress', 'completed')),
  time_label text not null default 'ဒီနေ့',
  duration_minutes integer not null default 20 check (duration_minutes between 5 and 300),
  assignee_id text not null references public.family_members(id) on delete cascade,
  day_of_week text not null default 'Mon' check (day_of_week in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  is_overdue boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_household_tasks_status on public.household_tasks (status);
create index if not exists idx_household_tasks_assignee on public.household_tasks (assignee_id);

drop trigger if exists trg_household_tasks_updated_at on public.household_tasks;
create trigger trg_household_tasks_updated_at
before update on public.household_tasks
for each row execute function public.set_updated_at();

-- 5. Smart Task Suggestions
create table if not exists public.smart_suggestions (
  id text primary key default ('sug-' || replace(gen_random_uuid()::text, '-', '')),
  task_title text not null check (char_length(trim(task_title)) between 1 and 200),
  category text not null check (category in ('Cleaning', 'Cooking', 'Laundry', 'Shopping')),
  time_label text not null default 'ည ၈:၀၀',
  duration_minutes integer not null default 20 check (duration_minutes between 5 and 300),
  recommended_member_id text not null references public.family_members(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'deferred')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_smart_suggestions_updated_at on public.smart_suggestions;
create trigger trg_smart_suggestions_updated_at
before update on public.smart_suggestions
for each row execute function public.set_updated_at();

-- 6. Task Exchange Requests
create table if not exists public.exchange_requests (
  id text primary key default ('ex-' || replace(gen_random_uuid()::text, '-', '')),
  from_member_id text not null references public.family_members(id) on delete cascade,
  to_member_id text not null references public.family_members(id) on delete cascade,
  task_title text not null check (char_length(trim(task_title)) between 1 and 200),
  time_ago text not null default 'ယခုလေးတင်',
  message text not null check (char_length(trim(message)) between 1 and 1000),
  proposed_time text not null default 'ညနေ ၆:၃၀',
  status text not null default 'pending' check (status in ('pending', 'approved', 'adjusted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_exchange_requests_updated_at on public.exchange_requests;
create trigger trg_exchange_requests_updated_at
before update on public.exchange_requests
for each row execute function public.set_updated_at();

-- 7. Family Recipes
create table if not exists public.recipes (
  id text primary key default ('rec-' || replace(gen_random_uuid()::text, '-', '')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  category_label text not null check (char_length(trim(category_label)) between 1 and 100),
  duration_minutes integer not null check (duration_minutes between 1 and 600),
  estimated_cost_mmk integer not null check (estimated_cost_mmk >= 0),
  servings integer not null default 4 check (servings between 1 and 50),
  image text not null,
  image_alt text not null,
  description text not null check (char_length(trim(description)) between 1 and 1000),
  ingredients text[] not null default '{}',
  steps text[] not null default '{}',
  saved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_recipes_updated_at on public.recipes;
create trigger trg_recipes_updated_at
before update on public.recipes
for each row execute function public.set_updated_at();

-- 8. Resource Articles
create table if not exists public.articles (
  id text primary key default ('art-' || replace(gen_random_uuid()::text, '-', '')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  category_label text not null check (char_length(trim(category_label)) between 1 and 100),
  read_minutes integer not null default 4 check (read_minutes between 1 and 120),
  author_name text not null check (char_length(trim(author_name)) between 1 and 100),
  image text not null,
  image_alt text not null,
  summary text not null check (char_length(trim(summary)) between 1 and 1000),
  paragraphs text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_articles_updated_at on public.articles;
create trigger trg_articles_updated_at
before update on public.articles
for each row execute function public.set_updated_at();

-- 9. Family Finance Entries
create table if not exists public.finance_entries (
  id text primary key default ('fin-' || replace(gen_random_uuid()::text, '-', '')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  category text not null check (category in ('Food', 'Utilities', 'Education', 'Savings', 'Household')),
  type text not null check (type in ('expense', 'income')),
  amount_mmk integer not null check (amount_mmk > 0),
  date_label text not null default 'ယနေ့',
  created_at timestamptz not null default now()
);

create index if not exists idx_finance_entries_created_at on public.finance_entries (created_at desc);

-- 10. Notifications
create table if not exists public.notifications (
  id text primary key default ('notif-' || replace(gen_random_uuid()::text, '-', '')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  body text not null check (char_length(trim(body)) between 1 and 1000),
  time_label text not null default 'ယခုလေးတင်',
  read boolean not null default false,
  target_view text not null default 'community' check (target_view in ('landing', 'community', 'household', 'smart', 'recipes', 'finance', 'resources', 'profile')),
  created_at timestamptz not null default now()
);

-- 11. Direct Messages
create table if not exists public.direct_messages (
  id text primary key default ('msg-' || replace(gen_random_uuid()::text, '-', '')),
  sender_id text not null,
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 100),
  avatar_key text not null default 'thiri',
  text text not null check (char_length(trim(text)) between 1 and 2000),
  time_label text not null default 'ယခုလေးတင်',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- Server routes use SUPABASE_SERVICE_ROLE_KEY securely on the backend.
-- ============================================================================
alter table public.family_members enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_comments enable row level security;
alter table public.household_tasks enable row level security;
alter table public.smart_suggestions enable row level security;
alter table public.exchange_requests enable row level security;
alter table public.recipes enable row level security;
alter table public.articles enable row level security;
alter table public.finance_entries enable row level security;
alter table public.notifications enable row level security;
alter table public.direct_messages enable row level security;
