-- 002: one model for the whole lifecycle.
--   work_items: epics (top level), issues (under an epic or standalone),
--               subtasks (under an issue).
--   documents:  PRDs, notes, and docs, optionally linked to a work item.
-- Old tables (initiatives, sub_initiatives) are kept as *_legacy for safety.

create sequence if not exists public.work_seq;

create table if not exists public.work_items (
  id uuid primary key default gen_random_uuid(),
  key text not null unique default ('BOF-' || nextval('public.work_seq')),
  type text not null check (type in ('epic', 'issue', 'subtask')),
  parent_id uuid references public.work_items(id) on delete cascade,
  title text not null,
  description text not null default '',      -- internal only
  public_summary text not null default '',   -- shown to requesters
  status text not null default 'To do',
  priority text not null default 'Medium'
    check (priority in ('Critical', 'High', 'Medium', 'Low')),
  assignee text not null default '',
  sprint text not null default '',
  quarter text not null default '',
  is_public boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Parent rules: epics are top level; subtasks sit under issues.
create or replace function public.check_work_parent()
returns trigger language plpgsql as $$
declare
  parent_type text;
begin
  if new.type = 'epic' and new.parent_id is not null then
    raise exception 'An epic cannot have a parent';
  end if;
  if new.type = 'subtask' then
    if new.parent_id is null then
      raise exception 'A subtask must belong to an issue';
    end if;
    select type into parent_type from public.work_items where id = new.parent_id;
    if parent_type is distinct from 'issue' then
      raise exception 'A subtask must belong to an issue';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists work_parent_check on public.work_items;
create trigger work_parent_check before insert or update on public.work_items
  for each row execute function public.check_work_parent();

drop trigger if exists touch_work_items on public.work_items;
create trigger touch_work_items before update on public.work_items
  for each row execute function public.touch_updated_at();

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('prd', 'note', 'doc')),
  title text not null,
  body text not null default '',
  work_item_id uuid references public.work_items(id) on delete set null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists touch_documents on public.documents;
create trigger touch_documents before update on public.documents
  for each row execute function public.touch_updated_at();

-- Copy existing data across, keeping ids so links still work.
insert into public.work_items
  (id, key, type, parent_id, title, description, public_summary, status, priority,
   assignee, sprint, quarter, is_public, created_at, updated_at)
select id, key, 'epic', null, title, internal_notes, public_summary, status, priority,
       assignee, sprint, quarter, is_public, created_at, updated_at
from public.initiatives
on conflict (id) do nothing;

insert into public.work_items
  (id, key, type, parent_id, title, description, public_summary, status, priority,
   assignee, sprint, quarter, is_public, created_at, updated_at)
select id, key, 'issue', initiative_id, title, internal_notes, '', status, priority,
       assignee, sprint, '', is_public, created_at, updated_at
from public.sub_initiatives
on conflict (id) do nothing;

-- Requests now link to work items (epics).
alter table public.requests drop constraint if exists requests_initiative_id_fkey;
alter table public.requests
  add constraint requests_initiative_id_fkey
  foreign key (initiative_id) references public.work_items(id) on delete set null;

-- Comments now attach to any work item.
alter table public.comments drop constraint if exists comments_target_type_check;
update public.comments set target_type = 'work_item';
alter table public.comments
  add constraint comments_target_type_check check (target_type in ('work_item'));

alter table public.work_items enable row level security;
alter table public.documents enable row level security;

drop policy if exists internal_work_items on public.work_items;
create policy internal_work_items on public.work_items for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

drop policy if exists internal_documents on public.documents;
create policy internal_documents on public.documents for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

-- Requester view: own requests, planned quarter and tasks only when the
-- linked epic is public. Tasks are public issues under that epic.
drop function if exists public.portal_list_requests();
create or replace function public.portal_list_requests()
returns table (
  id uuid, key text, title text, description text, status text, public_update text,
  planned_quarter text, created_at timestamptz, updated_at timestamptz, plan jsonb
)
language sql stable security definer set search_path = public as $$
  select
    r.id, r.key, r.title, r.description, r.status, r.public_update,
    case when e.is_public then e.quarter else '' end as planned_quarter,
    r.created_at, r.updated_at,
    case
      when e.id is null or not e.is_public then null
      else jsonb_build_object(
        'key', e.key,
        'title', e.title,
        'summary', e.public_summary,
        'status', e.status,
        'quarter', e.quarter,
        'done', (select count(*) from public.work_items c
                 where c.parent_id = e.id and c.type = 'issue' and c.is_public and c.status = 'Done'),
        'total', (select count(*) from public.work_items c
                  where c.parent_id = e.id and c.type = 'issue' and c.is_public),
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object('key', c.key, 'title', c.title, 'status', c.status)
                           order by c.key)
          from public.work_items c
          where c.parent_id = e.id and c.type = 'issue' and c.is_public
        ), '[]'::jsonb)
      )
    end as plan
  from public.requests r
  left join public.work_items e on e.id = r.initiative_id
  where r.submitted_by = auth.uid()
  order by r.created_at desc;
$$;

revoke all on function public.portal_list_requests() from public, anon;
grant execute on function public.portal_list_requests() to authenticated;

-- Keep the old tables as backups, out of the way.
alter table if exists public.sub_initiatives rename to sub_initiatives_legacy;
alter table if exists public.initiatives rename to initiatives_legacy;
