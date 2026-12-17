-- Eain Shin Ma (အိမ်ရှင်မ) — Supabase PostgreSQL Schema
-- Run this script in your Supabase project's SQL Editor.

create extension if not exists "pgcrypto";

create table if not exists public.family_members (
  id text primary key,
  name text not null,
  role_label text not null,
  handle text not null,
  avatar_key text not null,
  availability text not null check (availability in ('available', 'partially', 'busy', 'rest')),
  availability_label text not null,
  weekly_hours numeric(5, 2) not null default 0,
  is_rest_day boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.forum_posts (
  id text primary key,
  author_id text not null,
  author_name text not null,
  author_handle text not null,
  avatar_key text not null,
  is_anonymous boolean not null default false,
  time_label text not null,
  minutes_ago integer not null default 0,
  category text not null check (category in ('cooking', 'parenting', 'household', 'finance', 'wellness', 'business')),
  category_label text not null,
  title text not null,
  body text not null,
  image text,
  image_alt text,
  tags text[] not null default '{}',
  likes integer not null default 0,
  liked_by_me boolean not null default false,
  saved_by_me boolean not null default false,
  poll jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.forum_comments (
  id text primary key,
  post_id text not null references public.forum_posts(id) on delete cascade,
  author_id text not null,
  author_name text not null,
  avatar_key text not null,
  time_label text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_tasks (
  id text primary key,
  title text not null,
  category text not null check (category in ('Cleaning', 'Cooking', 'Laundry', 'Shopping')),
  priority text not null check (priority in ('High Priority', 'Medium', 'Low')),
  status text not null check (status in ('pending', 'in-progress', 'completed')),
  time_label text not null,
  duration_minutes integer not null default 20,
  assignee_id text not null,
  day_of_week text not null,
  is_overdue boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.smart_suggestions (
  id text primary key,
  task_title text not null,
  category text not null check (category in ('Cleaning', 'Cooking', 'Laundry', 'Shopping')),
  time_label text not null,
  duration_minutes integer not null default 20,
  recommended_member_id text not null,
  reason text not null,
  status text not null check (status in ('pending', 'accepted', 'deferred')),
  created_at timestamptz not null default now()
);

create table if not exists public.exchange_requests (
  id text primary key,
  from_member_id text not null,
  to_member_id text not null,
  task_title text not null,
  time_ago text not null,
  message text not null,
  proposed_time text not null,
  status text not null check (status in ('pending', 'approved', 'adjusted')),
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id text primary key,
  title text not null,
  category_label text not null,
  duration_minutes integer not null,
  estimated_cost_mmk integer not null,
  servings integer not null,
  image text not null,
  image_alt text not null,
  description text not null,
  ingredients text[] not null default '{}',
  steps text[] not null default '{}',
  saved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.finance_entries (
  id text primary key,
  title text not null,
  category text not null check (category in ('Food', 'Utilities', 'Education', 'Savings', 'Household')),
  type text not null check (type in ('expense', 'income')),
  amount_mmk integer not null check (amount_mmk > 0),
  date_label text not null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (server uses SUPABASE_SERVICE_ROLE_KEY to bypass RLS safely)
alter table public.family_members enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_comments enable row level security;
alter table public.household_tasks enable row level security;
alter table public.smart_suggestions enable row level security;
alter table public.exchange_requests enable row level security;
alter table public.recipes enable row level security;
alter table public.finance_entries enable row level security;
