-- NoirLab MVP — Supabase Schema
-- Run this in the Supabase SQL Editor (Project -> SQL Editor -> New query).

create extension if not exists pgcrypto;

-- 1. Staff profiles (Admin & Photographer; no Guest accounts)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null check (role in ('admin', 'photographer')),
  created_at timestamptz not null default now()
);

-- 2. Single active event configuration
create table if not exists public.active_event (
  id integer primary key default 1 check (id = 1),
  name text not null default 'NoirLab Live',
  access_code text not null default '2026' check (access_code ~ '^[0-9]{4,8}$'),
  updated_at timestamptz not null default now()
);

insert into public.active_event (id, name, access_code)
values (1, 'NoirLab Live', '2026')
on conflict (id) do nothing;

-- 3. Event photos (no photo titles/names per MVP blueprint)
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  event_id integer not null default 1 references public.active_event(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  width integer not null,
  height integer not null,
  size_bytes integer not null,
  params jsonb not null,
  processed_path text not null,
  original_path text not null,
  downloads integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_photos_created_at on public.photos (created_at desc);

-- 4. Gallery views (total & unique via anonymous visitor_id)
create table if not exists public.gallery_views (
  id bigint generated always as identity primary key,
  event_id integer not null default 1 references public.active_event(id) on delete cascade,
  visitor_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_views_event_visitor
  on public.gallery_views (event_id, visitor_id);

-- 5. Post-download optional guest feedback
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  event_id integer not null default 1 references public.active_event(id) on delete cascade,
  photo_id uuid references public.photos(id) on delete set null,
  visitor_id text,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_created_at on public.feedback (created_at desc);

-- 6. Custom studio presets (max 3 per staff user, enforced in API)
create table if not exists public.custom_presets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 32),
  params jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_custom_presets_user on public.custom_presets (user_id, created_at asc);

-- 7. Atomic download counter RPC
create or replace function public.increment_photo_downloads(p_photo_id uuid)
returns integer
language plpgsql
security definer
as $$
declare
  next_count integer;
begin
  update public.photos
  set downloads = downloads + 1
  where id = p_photo_id
  returning downloads into next_count;
  return next_count;
end;
$$;

-- 8. Row Level Security (server uses service_role key; deny direct anon table writes)
alter table public.profiles enable row level security;
alter table public.active_event enable row level security;
alter table public.photos enable row level security;
alter table public.gallery_views enable row level security;
alter table public.feedback enable row level security;
alter table public.custom_presets enable row level security;

-- 9. Storage bucket for processed B&W & original photos
insert into storage.buckets (id, name, public)
values ('noirlab-photos', 'noirlab-photos', true)
on conflict (id) do nothing;

-- Allow public read on storage objects in noirlab-photos (processed B&W images load via CDN)
drop policy if exists "Public read noirlab-photos" on storage.objects;
create policy "Public read noirlab-photos"
  on storage.objects for select
  using (bucket_id = 'noirlab-photos');

-- ============================================================================
-- SEEDING THE INITIAL ADMIN ACCOUNT (User responsibility in Supabase Dashboard)
-- 1. Go to Authentication -> Users -> Add user (Create new user with Email & Password,
--    check "Auto Confirm User").
-- 2. Copy the created user's UUID and run:
--
--    insert into public.profiles (id, name, email, role)
--    values ('<ADMIN_USER_UUID>', 'Admin', 'admin@tudominio.com', 'admin')
--    on conflict (id) do update set role = 'admin';
-- ============================================================================
