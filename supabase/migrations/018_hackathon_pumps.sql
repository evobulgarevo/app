-- AI Prompt Hackathon: the pump bar (added 2026-12-13).
-- Each signed-in visitor can pump a build up to 10 times. The build keeps a
-- running total, and its owner hears about it when someone hits max pump.
alter table public.hx_builds add column if not exists pumps int not null default 0;

create table if not exists public.hx_build_pumps (
  build_id uuid not null references public.hx_builds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  count int not null default 0 check (count between 0 and 10),
  updated_at timestamptz not null default now(),
  primary key (build_id, user_id)
);
alter table public.hx_build_pumps enable row level security;
drop policy if exists hx_build_pumps_read_own on public.hx_build_pumps;
create policy hx_build_pumps_read_own on public.hx_build_pumps for select to authenticated using (user_id = auth.uid());
grant select on public.hx_build_pumps to authenticated;

alter table public.hx_activity drop constraint if exists hx_activity_kind_check;
alter table public.hx_activity add constraint hx_activity_kind_check check (kind in ('vote', 'comment', 'interest', 'pump'));

create or replace function public.hx_notify(p_build uuid, p_actor uuid, p_kind text, p_body text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b public.hx_builds;
begin
  select * into b from public.hx_builds where id = p_build;
  if not found or b.user_id = p_actor then return; end if;
  if p_kind in ('vote', 'interest', 'pump') then
    delete from public.hx_activity a
     where a.user_id = b.user_id and a.build_id = p_build and a.kind = p_kind
       and a.actor_name = hx_display_name(p_actor) and a.read_at is null;
  end if;
  insert into public.hx_activity (user_id, actor_name, kind, build_id, build_title, body)
  values (b.user_id, hx_display_name(p_actor), p_kind, p_build, b.objective, p_body);
end;
$$;
revoke all on function public.hx_notify(uuid, uuid, text, text) from public, anon, authenticated;

-- One pump. Returns the caller's pumps on this build and the build's total.
create or replace function public.hx_pump(p_build uuid)
returns table (mine int, pumps int) language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  b public.hx_builds;
  cur int;
begin
  if uid is null then raise exception 'Sign in to pump.'; end if;
  select * into b from public.hx_builds where id = p_build and not hidden for update;
  if not found then raise exception 'That build is not in the feed.'; end if;
  if b.user_id = uid then raise exception 'You cannot pump your own build.'; end if;

  insert into public.hx_build_pumps (build_id, user_id, count) values (p_build, uid, 0)
  on conflict (build_id, user_id) do nothing;
  select count into cur from public.hx_build_pumps where build_id = p_build and user_id = uid for update;

  if cur < 10 then
    cur := cur + 1;
    update public.hx_build_pumps set count = cur, updated_at = now() where build_id = p_build and user_id = uid;
    update public.hx_builds set pumps = hx_builds.pumps + 1 where id = p_build;
    if cur = 10 then perform hx_notify(p_build, uid, 'pump', 'Max pump'); end if;
  end if;

  mine := cur;
  select hx_builds.pumps into pumps from public.hx_builds where id = p_build;
  return next;
end;
$$;
revoke all on function public.hx_pump(uuid) from public, anon;
grant execute on function public.hx_pump(uuid) to authenticated;
