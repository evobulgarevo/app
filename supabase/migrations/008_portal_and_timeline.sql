-- Already applied to the live project.

-- Clients see only their own client requests (never the team's internal
-- ones), open requests first.
create or replace function public.portal_list_requests()
 returns table(id uuid, key text, title text, description text, status text, public_update text, planned_quarter text, planned_sprint text, created_at timestamptz, updated_at timestamptz, plan jsonb, timeline jsonb)
 language sql stable security definer set search_path to 'public'
as $function$
  select
    r.id, r.key, r.title, r.description, r.status, r.public_update,
    case when e.is_public then e.quarter else '' end as planned_quarter,
    coalesce(s.name || ' · ' || to_char(s.starts_on, 'Mon DD') || ' – ' || to_char(s.ends_on, 'Mon DD'), '') as planned_sprint,
    r.created_at, r.updated_at,
    case
      when e.id is null or not e.is_public then null
      else jsonb_build_object(
        'key', e.key, 'title', e.title, 'summary', e.public_summary, 'status', e.status, 'quarter', e.quarter,
        'done', (select count(*) from public.work_items c where c.parent_id = e.id and c.type = 'issue' and c.is_public and c.status = 'Done'),
        'total', (select count(*) from public.work_items c where c.parent_id = e.id and c.type = 'issue' and c.is_public),
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object('key', c.key, 'title', c.title, 'status', c.status) order by c.key)
          from public.work_items c where c.parent_id = e.id and c.type = 'issue' and c.is_public
        ), '[]'::jsonb)
      )
    end as plan,
    coalesce((
      select jsonb_agg(jsonb_build_object('at', ev.happened_at, 'message', ev.message) order by ev.happened_at desc)
      from public.request_events ev where ev.request_id = r.id
    ), '[]'::jsonb) as timeline
  from public.requests r
  left join public.work_items e on e.id = r.initiative_id
  left join public.sprints s on s.id = r.sprint_id
  where r.submitted_by = auth.uid() and r.origin = 'client'
  order by (r.status in ('Done', 'Declined')), r.updated_at desc;
$function$;

-- Task status changes on a client's timeline: quick repeat clicks replace
-- each other instead of piling up.
create or replace function public.log_task_change()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.type = 'issue' and new.is_public and new.status is distinct from old.status and new.parent_id is not null then
    delete from public.request_events e
    using public.requests r
    where r.initiative_id = new.parent_id and e.request_id = r.id
      and e.message like 'Task ' || new.key || ' is now %'
      and e.happened_at > now() - interval '10 minutes';
    insert into public.request_events (request_id, message)
    select r.id, 'Task ' || new.key || ' is now ' || new.status
    from public.requests r
    where r.initiative_id = new.parent_id;
  end if;
  return new;
end;
$$;
