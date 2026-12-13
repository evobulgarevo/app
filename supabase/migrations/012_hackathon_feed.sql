-- AI Prompt Hackathon: the builds feed (added 2026-12-13).
-- Every finished game (solo practice included) publishes each player's final
-- build here. Anyone can browse the feed; signed-in players vote on builds
-- (one vote each, never their own). Owners can hide their own builds.

create table if not exists public.hx_builds (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hx_hackathons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  objective text,
  objective_kind text,
  prompts text[] not null default '{}',
  html text not null,
  practice boolean not null default false,
  place int,
  players int not null default 1,
  likes int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (hackathon_id, user_id)
);
create index if not exists hx_builds_top_idx on public.hx_builds (likes desc, created_at desc) where not hidden;
create index if not exists hx_builds_new_idx on public.hx_builds (created_at desc) where not hidden;
create index if not exists hx_builds_user_idx on public.hx_builds (user_id, created_at desc);

create table if not exists public.hx_build_votes (
  build_id uuid not null references public.hx_builds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (build_id, user_id)
);

alter table public.hx_builds enable row level security;
alter table public.hx_build_votes enable row level security;

drop policy if exists hx_builds_read on public.hx_builds;
create policy hx_builds_read on public.hx_builds for select to anon, authenticated
  using (not hidden or user_id = auth.uid());
drop policy if exists hx_build_votes_read_own on public.hx_build_votes;
create policy hx_build_votes_read_own on public.hx_build_votes for select to authenticated
  using (user_id = auth.uid());
grant select on public.hx_builds to anon, authenticated;
grant select on public.hx_build_votes to authenticated;

-- Publish every player's final build of a finished game.
create or replace function public.hx_publish_builds(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.hx_builds (hackathon_id, user_id, display_name, objective, objective_kind,
                                prompts, html, practice, place, players, created_at)
  select p.hackathon_id, p.user_id, p.display_name, h.objective, h.objective_kind,
         coalesce((select array_agg(q.prompt order by q.n) from public.hx_prompts q
                    where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done'), '{}'),
         (select q.output_html from public.hx_prompts q
           where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null
           order by q.n desc limit 1),
         h.max_players = 1, p.place,
         (select count(*) from public.hx_players x where x.hackathon_id = p_id),
         coalesce(h.finished_at, now())
    from public.hx_players p
    join public.hx_hackathons h on h.id = p.hackathon_id
   where p.hackathon_id = p_id
     and exists (select 1 from public.hx_prompts q
                  where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null)
  on conflict (hackathon_id, user_id) do nothing;
end;
$$;
revoke all on function public.hx_publish_builds(uuid) from public, anon, authenticated;

create or replace function public.hx_finish(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.hx_players p
     set votes = coalesce((select count(*) from public.hx_votes v
                            where v.hackathon_id = p_id and v.target_id = p.user_id), 0)
   where p.hackathon_id = p_id;

  with ranked as (
    select user_id, rank() over (order by votes desc, last_output_at asc) as r
      from public.hx_players
     where hackathon_id = p_id and last_output_at is not null
  )
  update public.hx_players p set place = ranked.r
    from ranked where p.hackathon_id = p_id and p.user_id = ranked.user_id;

  update public.hx_hackathons set status = 'finished', finished_at = now() where id = p_id;

  perform public.hx_publish_builds(p_id);
end;
$$;

-- Vote for a build, or take the vote back. Returns the new state.
create or replace function public.hx_toggle_build_vote(p_build uuid)
returns table (voted boolean, likes int) language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  b public.hx_builds;
begin
  if uid is null then raise exception 'Sign in to vote.'; end if;
  select * into b from public.hx_builds where id = p_build and not hidden for update;
  if not found then raise exception 'That build is not in the feed.'; end if;
  if b.user_id = uid then raise exception 'You cannot vote for your own build.'; end if;

  if exists (select 1 from public.hx_build_votes v where v.build_id = p_build and v.user_id = uid) then
    delete from public.hx_build_votes v where v.build_id = p_build and v.user_id = uid;
    update public.hx_builds set likes = greatest(hx_builds.likes - 1, 0) where id = p_build returning hx_builds.likes into likes;
    voted := false;
  else
    insert into public.hx_build_votes (build_id, user_id) values (p_build, uid);
    update public.hx_builds set likes = hx_builds.likes + 1 where id = p_build returning hx_builds.likes into likes;
    voted := true;
  end if;
  return next;
end;
$$;
revoke all on function public.hx_toggle_build_vote(uuid) from public, anon;
grant execute on function public.hx_toggle_build_vote(uuid) to authenticated;

-- Owners can take their own build out of the feed, or put it back.
create or replace function public.hx_set_build_hidden(p_build uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  update public.hx_builds set hidden = p_hidden where id = p_build and user_id = auth.uid();
  if not found then raise exception 'You can only change your own builds.'; end if;
end;
$$;
revoke all on function public.hx_set_build_hidden(uuid, boolean) from public, anon;
grant execute on function public.hx_set_build_hidden(uuid, boolean) to authenticated;

-- Builds from games that finished before the feed existed.
do $$
declare r record;
begin
  for r in select id from public.hx_hackathons where status = 'finished' loop
    perform public.hx_publish_builds(r.id);
  end loop;
end $$;
