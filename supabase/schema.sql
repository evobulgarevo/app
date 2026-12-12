-- Boffo app schema.
-- Run once in the Supabase SQL editor for the project. Safe to re-run.
--
-- Access model
--   internal users: full read/write on everything below.
--   external users: can insert their own requests, and read their own
--     requests and public progress ONLY through portal_list_requests().
--     They have no direct select on initiatives, sub-initiatives, comments
--     or internal notes, so sensitive data never reaches their browser.

-- ---------------------------------------------------------------------
-- Profiles and roles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default '',
  role text not null default 'external' check (role in ('internal', 'external')),
  created_at timestamptz not null default now()
);

create or replace function public.is_internal()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'internal'
  );
$$;

-- Every new Google sign-in gets a profile with role 'external'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Internal work: initiatives and sub-initiatives
-- ---------------------------------------------------------------------
create sequence if not exists public.initiative_seq;
create sequence if not exists public.request_seq;

create table if not exists public.initiatives (
  id uuid primary key default gen_random_uuid(),
  key text not null unique default ('INIT-' || nextval('public.initiative_seq')),
  title text not null,
  internal_notes text not null default '',
  public_summary text not null default '',
  status text not null default 'To do',
  priority text not null default 'Medium'
    check (priority in ('Critical', 'High', 'Medium', 'Low')),
  assignee text not null default '',
  sprint text not null default '',
  quarter text not null default '',
  is_public boolean not null default false,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sub_initiatives (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null references public.initiatives(id) on delete cascade,
  key text not null unique default '',
  title text not null,
  internal_notes text not null default '',
  status text not null default 'To do',
  priority text not null default 'Medium'
    check (priority in ('Critical', 'High', 'Medium', 'Low')),
  assignee text not null default '',
  sprint text not null default '',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sub-initiative keys: parent key + ".n", e.g. INIT-3.2
create or replace function public.assign_sub_key()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_key text;
  next_no int;
begin
  select key into parent_key from public.initiatives where id = new.initiative_id;
  select coalesce(max(substring(key from '(\d+)$')::int), 0) + 1
    into next_no
    from public.sub_initiatives
    where initiative_id = new.initiative_id;
  new.key := parent_key || '.' || next_no;
  return new;
end;
$$;

drop trigger if exists sub_key_before_insert on public.sub_initiatives;
create trigger sub_key_before_insert
  before insert on public.sub_initiatives
  for each row execute function public.assign_sub_key();

-- ---------------------------------------------------------------------
-- Requests from users (external), triaged internally
-- ---------------------------------------------------------------------
create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  key text not null unique default ('REQ-' || nextval('public.request_seq')),
  submitted_by uuid not null references public.profiles(id) default auth.uid(),
  title text not null,
  description text not null default '',
  status text not null default 'Submitted'
    check (status in ('Submitted', 'Under review', 'Planned', 'In progress', 'Done', 'Declined')),
  public_update text not null default '',   -- shown to the requester
  internal_notes text not null default '',  -- never shown to the requester
  initiative_id uuid references public.initiatives(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Requesters cannot choose status, link, or notes when they submit.
create or replace function public.guard_request_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_internal() then
    new.status := 'Submitted';
    new.initiative_id := null;
    new.internal_notes := '';
    new.public_update := '';
  end if;
  return new;
end;
$$;

drop trigger if exists request_guard_insert on public.requests;
create trigger request_guard_insert
  before insert on public.requests
  for each row execute function public.guard_request_insert();

-- ---------------------------------------------------------------------
-- Internal comments and workflow settings
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('initiative', 'sub')),
  target_id uuid not null,
  author_id uuid references auth.users(id) default auth.uid(),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null
);

insert into public.app_settings (key, value)
values ('workflow_columns', '["To do", "In progress", "Done"]'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists touch_initiatives on public.initiatives;
create trigger touch_initiatives before update on public.initiatives
  for each row execute function public.touch_updated_at();

drop trigger if exists touch_subs on public.sub_initiatives;
create trigger touch_subs before update on public.sub_initiatives
  for each row execute function public.touch_updated_at();

drop trigger if exists touch_requests on public.requests;
create trigger touch_requests before update on public.requests
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.initiatives enable row level security;
alter table public.sub_initiatives enable row level security;
alter table public.requests enable row level security;
alter table public.comments enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_internal());

drop policy if exists profiles_update_internal on public.profiles;
create policy profiles_update_internal on public.profiles for update to authenticated
  using (public.is_internal()) with check (public.is_internal());

drop policy if exists internal_initiatives on public.initiatives;
create policy internal_initiatives on public.initiatives for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

drop policy if exists internal_subs on public.sub_initiatives;
create policy internal_subs on public.sub_initiatives for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

drop policy if exists internal_requests on public.requests;
create policy internal_requests on public.requests for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

drop policy if exists requests_insert_own on public.requests;
create policy requests_insert_own on public.requests for insert to authenticated
  with check (submitted_by = auth.uid());

drop policy if exists internal_comments on public.comments;
create policy internal_comments on public.comments for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

drop policy if exists internal_settings on public.app_settings;
create policy internal_settings on public.app_settings for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

-- ---------------------------------------------------------------------
-- External view: the only data a requester can read
-- ---------------------------------------------------------------------
-- Returns the caller's own requests. Linked initiative details are included
-- only when that initiative is marked public, and only its public tasks,
-- with no assignees, priorities, notes or internal summaries.
create or replace function public.portal_list_requests()
returns table (
  id uuid,
  key text,
  title text,
  description text,
  status text,
  public_update text,
  created_at timestamptz,
  updated_at timestamptz,
  initiative jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.id,
    r.key,
    r.title,
    r.description,
    r.status,
    r.public_update,
    r.created_at,
    r.updated_at,
    case
      when i.id is null or not i.is_public then null
      else jsonb_build_object(
        'key', i.key,
        'title', i.title,
        'summary', i.public_summary,
        'status', i.status,
        'quarter', i.quarter,
        'done', (select count(*) from public.sub_initiatives s
                 where s.initiative_id = i.id and s.is_public and s.status = 'Done'),
        'total', (select count(*) from public.sub_initiatives s
                  where s.initiative_id = i.id and s.is_public),
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object('key', s.key, 'title', s.title, 'status', s.status)
                           order by s.key)
          from public.sub_initiatives s
          where s.initiative_id = i.id and s.is_public
        ), '[]'::jsonb)
      )
    end as initiative
  from public.requests r
  left join public.initiatives i on i.id = r.initiative_id
  where r.submitted_by = auth.uid()
  order by r.created_at desc;
$$;

revoke all on function public.portal_list_requests() from public, anon;
grant execute on function public.portal_list_requests() to authenticated;
revoke all on function public.is_internal() from public, anon;
grant execute on function public.is_internal() to authenticated;

-- ---------------------------------------------------------------------
-- After the first sign-in, make yourself an internal user:
--   update public.profiles set role = 'internal' where email = 'your-email@example.com';
-- ---------------------------------------------------------------------
