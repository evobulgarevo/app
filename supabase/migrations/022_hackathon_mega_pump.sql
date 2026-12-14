-- Mega pump: after the first 10 (max pump), a second stage runs to 100.
alter table public.hx_build_pumps drop constraint if exists hx_build_pumps_count_check;
alter table public.hx_build_pumps add constraint hx_build_pumps_count_check check (count >= 0 and count <= 100);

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

  insert into public.hx_build_pumps (build_id, user_id, count) values (p_build, uid, 0)
  on conflict (build_id, user_id) do nothing;
  select count into cur from public.hx_build_pumps where build_id = p_build and user_id = uid for update;

  if cur < 100 then
    cur := cur + 1;
    update public.hx_build_pumps set count = cur, updated_at = now() where build_id = p_build and user_id = uid;
    update public.hx_builds set pumps = hx_builds.pumps + 1 where id = p_build;
    if cur = 10 then perform hx_notify(p_build, uid, 'pump', 'Max pump'); end if;
    if cur = 100 then perform hx_notify(p_build, uid, 'pump', 'Mega pump'); end if;
  end if;

  mine := cur;
  select hx_builds.pumps into pumps from public.hx_builds where id = p_build;
  return next;
end;
$$;
