-- 003: initiatives (renamed from epics), 2-week sprints, documents removed.
-- Applied to project tmxxqkxrwuzpjqgpyfqh.

alter table public.work_items drop constraint if exists work_items_type_check;
update public.work_items set type = 'initiative' where type = 'epic';
alter table public.work_items add constraint work_items_type_check check (type in ('initiative', 'issue', 'subtask'));

create or replace function public.check_work_parent()
returns trigger language plpgsql as $$
declare
  parent_type text;
begin
  if new.type = 'initiative' and new.parent_id is not null then
    raise exception 'An initiative cannot have a parent';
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

create table if not exists public.sprints (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  created_at timestamptz not null default now()
);

alter table public.sprints enable row level security;

drop policy if exists internal_sprints on public.sprints;
create policy internal_sprints on public.sprints for all to authenticated
  using (public.is_internal()) with check (public.is_internal());

alter table public.work_items add column if not exists sprint_id uuid references public.sprints(id) on delete set null;
alter table public.work_items drop column if exists sprint;
alter table public.requests add column if not exists sprint_id uuid references public.sprints(id) on delete set null;

drop table if exists public.documents;

drop function if exists public.portal_list_requests();
create or replace function public.portal_list_requests()
returns table (id uuid, key text, title text, description text, status text, public_update text, planned_quarter text, planned_sprint text, created_at timestamptz, updated_at timestamptz, plan jsonb)
language sql stable security definer set search_path = public as $$
  select
    r.id, r.key, r.title, r.description, r.status, r.public_update,
    case when e.is_public then e.quarter else '' end as planned_quarter,
    coalesce(s.name || ' · ' || to_char(s.starts_on, 'Mon DD') || ' – ' || to_char(s.ends_on, 'Mon DD'), '') as planned_sprint,
    r.created_at, r.updated_at,
    case
      when e.id is null or not e.is_public then null
      else jsonb_build_object(
        'key', e.key,
        'title', e.title,
        'summary', e.public_summary,
        'status', e.status,
        'quarter', e.quarter,
        'done', (select count(*) from public.work_items c where c.parent_id = e.id and c.type = 'issue' and c.is_public and c.status = 'Done'),
        'total', (select count(*) from public.work_items c where c.parent_id = e.id and c.type = 'issue' and c.is_public),
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object('key', c.key, 'title', c.title, 'status', c.status) order by c.key)
          from public.work_items c
          where c.parent_id = e.id and c.type = 'issue' and c.is_public
        ), '[]'::jsonb)
      )
    end as plan
  from public.requests r
  left join public.work_items e on e.id = r.initiative_id
  left join public.sprints s on s.id = r.sprint_id
  where r.submitted_by = auth.uid()
  order by r.created_at desc;
$$;

revoke all on function public.portal_list_requests() from public, anon;
grant execute on function public.portal_list_requests() to authenticated;

-- 004 (applied separately): where a request came from, set explicitly. Defaults to client.
alter table public.requests add column if not exists origin text not null default 'client' check (origin in ('client', 'internal'));

-- 005 (applied separately): requester-visible timeline. request_events is written by triggers and read only through portal_list_requests(), which now returns timeline.
