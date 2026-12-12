-- Docs: Notion-style pages, nested, optionally linked to an initiative.
-- Internal users only. Already applied to the live project.

create table if not exists public.docs (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.docs(id) on delete cascade,
  title text not null default '',
  icon text not null default '',
  content jsonb not null default '[]'::jsonb,
  initiative_id uuid references public.work_items(id) on delete set null,
  position double precision not null default extract(epoch from now()),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  updated_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists docs_parent_idx on public.docs(parent_id);
create index if not exists docs_initiative_idx on public.docs(initiative_id);

alter table public.docs enable row level security;

drop policy if exists internal_docs on public.docs;
create policy internal_docs on public.docs
  for all using (public.is_internal()) with check (public.is_internal());

create or replace function public.docs_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

drop trigger if exists touch_docs on public.docs;
create trigger touch_docs before update on public.docs
  for each row execute function public.docs_touch();

-- Requests logged by the team stay internal; client inserts are forced to
-- a clean submitted state.
create or replace function public.guard_request_insert()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_internal() then
    new.status := 'Submitted';
    new.initiative_id := null;
    new.sprint_id := null;
    new.internal_notes := '';
    new.public_update := '';
    new.origin := 'client';
  end if;
  return new;
end;
$$;

notify pgrst, 'reload schema';
