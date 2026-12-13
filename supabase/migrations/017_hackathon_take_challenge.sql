-- AI Prompt Hackathon: take on any build's challenge in a fresh solo game (added 2026-12-13).
-- Unlike "keep building", the new game starts from a blank page.
alter table public.hx_hackathons add column if not exists challenge_build_id uuid references public.hx_builds(id) on delete set null;

create or replace function public.hx_take_challenge(p_build uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  b public.hx_builds;
  new_id uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select * into b from public.hx_builds where id = p_build and (not hidden or user_id = uid);
  if not found or b.objective is null then raise exception 'That build is not in the feed.'; end if;
  if hx_my_active() is not null then
    raise exception 'You are already in a hackathon. Finish or leave it first.';
  end if;

  insert into public.hx_hackathons (creator_id, prompt_limit, time_limit_seconds, max_players, category, challenge_build_id)
  values (uid, 3, 180, 1, coalesce(nullif(b.objective_kind, ''), 'any'), p_build)
  returning id into new_id;
  insert into public.hx_players (hackathon_id, user_id, display_name)
  values (new_id, uid, hx_display_name(uid));
  perform hx_start(new_id);
  return new_id;
end;
$$;
revoke all on function public.hx_take_challenge(uuid) from public, anon;
grant execute on function public.hx_take_challenge(uuid) to authenticated;

-- Continued games and taken challenges keep the original challenge.
create or replace function public.hx_start(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.hx_hackathons;
  b public.hx_builds;
  o record;
begin
  select * into h from public.hx_hackathons where id = p_id;
  if coalesce(h.base_build_id, h.challenge_build_id) is not null then
    select * into b from public.hx_builds where id = coalesce(h.base_build_id, h.challenge_build_id);
  end if;
  if b.id is not null and b.objective is not null then
    update public.hx_hackathons
       set status = 'live', objective = b.objective, objective_kind = b.objective_kind,
           started_at = now(), ends_at = now() + make_interval(secs => h.time_limit_seconds)
     where id = p_id;
    return;
  end if;
  select * into o from hx_make_objective(h.category);
  update public.hx_hackathons
     set status = 'live', objective = o.objective, objective_kind = o.kind,
         started_at = now(), ends_at = now() + make_interval(secs => h.time_limit_seconds)
   where id = p_id;
end;
$$;
revoke all on function public.hx_start(uuid) from public, anon, authenticated;
