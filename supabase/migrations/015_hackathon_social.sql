-- AI Prompt Hackathon: the social layer (added 2026-12-13).
-- * Players can finish early ("Done") before the clock or their prompts run out.
-- * Builds get a page of their own: views, comments and "I'd use this" (demand).
-- * Owners can keep building on a finished build in a new solo game.
-- * Owners hear about votes, comments and demand through an activity feed.
-- * A leaderboard ranks players by the votes their builds received.

alter table public.hx_players add column if not exists done_at timestamptz;
alter table public.hx_hackathons add column if not exists base_build_id uuid references public.hx_builds(id) on delete set null;
alter table public.hx_builds add column if not exists views int not null default 0;
alter table public.hx_builds add column if not exists interest int not null default 0;
alter table public.hx_builds add column if not exists comments int not null default 0;
alter table public.hx_builds add column if not exists parent_id uuid references public.hx_builds(id) on delete set null;

create index if not exists hx_builds_kind_idx on public.hx_builds (objective_kind, likes desc) where not hidden;

-- ---------------------------------------------------------------------
-- Comments, demand and activity
-- ---------------------------------------------------------------------
create table if not exists public.hx_build_comments (
  id uuid primary key default gen_random_uuid(),
  build_id uuid not null references public.hx_builds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists hx_build_comments_build_idx on public.hx_build_comments (build_id, created_at desc);

create table if not exists public.hx_build_interest (
  build_id uuid not null references public.hx_builds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (build_id, user_id)
);

create table if not exists public.hx_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,  -- who is told
  actor_name text not null,
  kind text not null check (kind in ('vote', 'comment', 'interest')),
  build_id uuid references public.hx_builds(id) on delete cascade,
  build_title text,
  body text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists hx_activity_user_idx on public.hx_activity (user_id, created_at desc);

alter table public.hx_build_comments enable row level security;
alter table public.hx_build_interest enable row level security;
alter table public.hx_activity enable row level security;

drop policy if exists hx_build_comments_read on public.hx_build_comments;
create policy hx_build_comments_read on public.hx_build_comments for select to anon, authenticated
  using (exists (select 1 from public.hx_builds b where b.id = build_id and (not b.hidden or b.user_id = auth.uid())));
drop policy if exists hx_build_interest_read_own on public.hx_build_interest;
create policy hx_build_interest_read_own on public.hx_build_interest for select to authenticated
  using (user_id = auth.uid());
drop policy if exists hx_activity_read_own on public.hx_activity;
create policy hx_activity_read_own on public.hx_activity for select to authenticated
  using (user_id = auth.uid());

grant select on public.hx_build_comments to anon, authenticated;
grant select on public.hx_build_interest to authenticated;
grant select on public.hx_activity to authenticated;

-- Tell a build's owner about something, unless they did it themself.
create or replace function public.hx_notify(p_build uuid, p_actor uuid, p_kind text, p_body text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b public.hx_builds;
begin
  select * into b from public.hx_builds where id = p_build;
  if not found or b.user_id = p_actor then return; end if;
  -- One unread vote or interest note per person per build is enough.
  if p_kind in ('vote', 'interest') then
    delete from public.hx_activity a
     where a.user_id = b.user_id and a.build_id = p_build and a.kind = p_kind
       and a.actor_name = hx_display_name(p_actor) and a.read_at is null;
  end if;
  insert into public.hx_activity (user_id, actor_name, kind, build_id, build_title, body)
  values (b.user_id, hx_display_name(p_actor), p_kind, p_build, b.objective, p_body);
end;
$$;
revoke all on function public.hx_notify(uuid, uuid, text, text) from public, anon, authenticated;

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
    perform hx_notify(p_build, uid, 'vote');
  end if;
  return next;
end;
$$;
revoke all on function public.hx_toggle_build_vote(uuid) from public, anon;
grant execute on function public.hx_toggle_build_vote(uuid) to authenticated;

-- "I'd use this": a signed-in visitor says they want the thing. Returns the new state.
create or replace function public.hx_toggle_interest(p_build uuid)
returns table (wanted boolean, interest int) language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  perform 1 from public.hx_builds where id = p_build and not hidden for update;
  if not found then raise exception 'That build is not in the feed.'; end if;

  if exists (select 1 from public.hx_build_interest i where i.build_id = p_build and i.user_id = uid) then
    delete from public.hx_build_interest i where i.build_id = p_build and i.user_id = uid;
    update public.hx_builds set interest = greatest(hx_builds.interest - 1, 0) where id = p_build returning hx_builds.interest into interest;
    wanted := false;
  else
    insert into public.hx_build_interest (build_id, user_id) values (p_build, uid);
    update public.hx_builds set interest = hx_builds.interest + 1 where id = p_build returning hx_builds.interest into interest;
    wanted := true;
    perform hx_notify(p_build, uid, 'interest');
  end if;
  return next;
end;
$$;
revoke all on function public.hx_toggle_interest(uuid) from public, anon;
grant execute on function public.hx_toggle_interest(uuid) to authenticated;

create or replace function public.hx_add_comment(p_build uuid, p_body text)
returns public.hx_build_comments language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c public.hx_build_comments;
begin
  if uid is null then raise exception 'Sign in to comment.'; end if;
  if p_body is null or length(trim(p_body)) = 0 then raise exception 'Write something first.'; end if;
  if length(p_body) > 1000 then raise exception 'Keep comments under 1,000 characters.'; end if;
  perform 1 from public.hx_builds where id = p_build and (not hidden or user_id = uid);
  if not found then raise exception 'That build is not in the feed.'; end if;
  if (select count(*) from public.hx_build_comments where user_id = uid and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Slow down a little: try again in a minute.';
  end if;

  insert into public.hx_build_comments (build_id, user_id, display_name, body)
  values (p_build, uid, hx_display_name(uid), trim(p_body))
  returning * into c;
  update public.hx_builds set comments = comments + 1 where id = p_build;
  perform hx_notify(p_build, uid, 'comment', left(trim(p_body), 140));
  return c;
end;
$$;
revoke all on function public.hx_add_comment(uuid, text) from public, anon;
grant execute on function public.hx_add_comment(uuid, text) to authenticated;

-- Comment authors and build owners can remove a comment.
create or replace function public.hx_delete_comment(p_comment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.hx_build_comments;
begin
  select * into c from public.hx_build_comments where id = p_comment;
  if not found then return; end if;
  if c.user_id <> auth.uid() and not exists (select 1 from public.hx_builds b where b.id = c.build_id and b.user_id = auth.uid()) then
    raise exception 'You can only remove your own comments.';
  end if;
  delete from public.hx_build_comments where id = p_comment;
  update public.hx_builds set comments = greatest(comments - 1, 0) where id = c.build_id;
end;
$$;
revoke all on function public.hx_delete_comment(uuid) from public, anon;
grant execute on function public.hx_delete_comment(uuid) to authenticated;

-- Count a view of a build's page.
create or replace function public.hx_view_build(p_build uuid)
returns void language sql security definer set search_path = public as $$
  update public.hx_builds set views = views + 1 where id = p_build and not hidden;
$$;
revoke all on function public.hx_view_build(uuid) from public;
grant execute on function public.hx_view_build(uuid) to anon, authenticated;

create or replace function public.hx_mark_activity_read()
returns void language sql security definer set search_path = public as $$
  update public.hx_activity set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
revoke all on function public.hx_mark_activity_read() from public, anon;
grant execute on function public.hx_mark_activity_read() to authenticated;

-- ---------------------------------------------------------------------
-- Leaderboard: players ranked by the votes their visible builds received
-- ---------------------------------------------------------------------
create or replace function public.hx_leaderboard(p_limit int default 50)
returns table (user_id uuid, display_name text, votes bigint, builds bigint, wins bigint, interest bigint, rank bigint)
language sql stable security definer set search_path = public as $$
  with t as (
    select b.user_id,
           (array_agg(b.display_name order by b.created_at desc))[1] as display_name,
           coalesce(sum(b.likes), 0) as votes,
           count(*) as builds,
           count(*) filter (where b.place = 1 and b.players > 1) as wins,
           coalesce(sum(b.interest), 0) as interest,
           max(b.created_at) as last_at
      from public.hx_builds b
     where not b.hidden
     group by b.user_id
  )
  select user_id, display_name, votes, builds, wins, interest,
         rank() over (order by votes desc, wins desc, builds desc)
    from t
   order by votes desc, wins desc, builds desc, last_at desc
   limit greatest(1, least(p_limit, 200));
$$;
revoke all on function public.hx_leaderboard(int) from public;
grant execute on function public.hx_leaderboard(int) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Finish early, and keep building on a finished build
-- ---------------------------------------------------------------------
create or replace function public.hx_done(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from public.hx_hackathons where id = p_id and status = 'live') then
    raise exception 'This hackathon is not running.';
  end if;
  if exists (select 1 from public.hx_prompts where hackathon_id = p_id and user_id = uid and status = 'building') then
    raise exception 'Wait for your build to finish first.';
  end if;
  update public.hx_players set done_at = coalesce(done_at, now())
   where hackathon_id = p_id and user_id = uid and left_at is null;
  if not found then raise exception 'You are not in this hackathon.'; end if;
  return hx_advance(p_id);
end;
$$;
revoke all on function public.hx_done(uuid) from public, anon;
grant execute on function public.hx_done(uuid) to authenticated;

create or replace function public.hx_continue(p_build uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  b public.hx_builds;
  new_id uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select * into b from public.hx_builds where id = p_build;
  if not found or b.user_id <> uid then raise exception 'You can only keep building your own builds.'; end if;
  if hx_my_active() is not null then
    raise exception 'You are already in a hackathon. Finish or leave it first.';
  end if;

  insert into public.hx_hackathons (creator_id, prompt_limit, time_limit_seconds, max_players, category, base_build_id)
  values (uid, 3, 180, 1, coalesce(nullif(b.objective_kind, ''), 'any'), p_build)
  returning id into new_id;
  insert into public.hx_players (hackathon_id, user_id, display_name)
  values (new_id, uid, hx_display_name(uid));
  perform hx_start(new_id);
  return new_id;
end;
$$;
revoke all on function public.hx_continue(uuid) from public, anon;
grant execute on function public.hx_continue(uuid) to authenticated;

-- A continued game keeps the original challenge.
create or replace function public.hx_start(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.hx_hackathons;
  b public.hx_builds;
  o record;
begin
  select * into h from public.hx_hackathons where id = p_id;
  if h.base_build_id is not null then
    select * into b from public.hx_builds where id = h.base_build_id;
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

-- The first prompt of a continued game builds on the original page.
create or replace function public.hx_reserve_prompt(p_id uuid, p_prompt text)
returns table (prompt_id uuid, n int, previous_html text, objective text, objective_kind text, prompt_limit int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h public.hx_hackathons;
  pl public.hx_players;
  new_id uuid;
  new_n int;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if p_prompt is null or length(trim(p_prompt)) = 0 then raise exception 'Write a prompt first.'; end if;
  if length(p_prompt) > 4000 then raise exception 'Keep your prompt under 4,000 characters.'; end if;

  select * into h from public.hx_hackathons where id = p_id;
  if not found then raise exception 'That hackathon does not exist.'; end if;
  if h.status <> 'live' then raise exception 'This hackathon is not running.'; end if;
  if now() >= h.ends_at then raise exception 'Time is up.'; end if;

  select * into pl from public.hx_players where hackathon_id = p_id and user_id = uid for update;
  if not found then raise exception 'You are not in this hackathon.'; end if;
  if pl.left_at is not null then raise exception 'You left this hackathon.'; end if;
  if pl.done_at is not null then raise exception 'You already finished.'; end if;
  if pl.prompts_used >= h.prompt_limit then raise exception 'You have used all your prompts.'; end if;
  if exists (select 1 from public.hx_prompts where hackathon_id = p_id and user_id = uid and status = 'building') then
    raise exception 'Wait for your last prompt to finish building.';
  end if;

  new_n := pl.prompts_used + 1;
  insert into public.hx_prompts (hackathon_id, user_id, n, prompt)
  values (p_id, uid, new_n, trim(p_prompt))
  returning id into new_id;

  update public.hx_players set prompts_used = new_n where hackathon_id = p_id and user_id = uid;

  return query
    select new_id, new_n,
           coalesce(
             (select x.output_html from public.hx_prompts x
               where x.hackathon_id = p_id and x.user_id = uid and x.status = 'done'
               order by x.n desc limit 1),
             (select b.html from public.hx_builds b where b.id = h.base_build_id)),
           h.objective, h.objective_kind, h.prompt_limit;
end;
$$;
revoke all on function public.hx_reserve_prompt(uuid, text) from public, anon;
grant execute on function public.hx_reserve_prompt(uuid, text) to authenticated;

-- Players who pressed Done count as finished.
create or replace function public.hx_advance(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  h public.hx_hackathons;
  players int;
  done_all boolean;
  building int;
  with_output int;
  voters int;
  cast_votes int;
begin
  select * into h from public.hx_hackathons where id = p_id for update;
  if not found then return null; end if;

  if h.status = 'live' then
    select count(*), bool_and(prompts_used >= h.prompt_limit or done_at is not null),
           count(*) filter (where last_output_at is not null)
      into players, done_all, with_output
      from public.hx_players where hackathon_id = p_id and left_at is null;

    -- Builds that are still running get up to 3 minutes after the bell.
    select count(*) into building from public.hx_prompts q
     where q.hackathon_id = p_id and q.status = 'building' and q.created_at > now() - interval '3 minutes'
       and exists (select 1 from public.hx_players p
                    where p.hackathon_id = p_id and p.user_id = q.user_id and p.left_at is null);

    if building > 0 then return h.status; end if;
    if not (now() >= h.ends_at or coalesce(done_all, false)) then return h.status; end if;

    -- Give back prompts whose build never came back.
    with stale as (
      delete from public.hx_prompts
       where hackathon_id = p_id and status = 'building'
      returning user_id
    )
    update public.hx_players p set prompts_used = greatest(p.prompts_used - 1, 0)
      from stale where p.hackathon_id = p_id and p.user_id = stale.user_id;

    if with_output >= 2 then
      update public.hx_hackathons
         set status = 'voting', voting_ends_at = now() + interval '90 seconds',
             ends_at = least(ends_at, now())
       where id = p_id;
      return 'voting';
    end if;

    perform hx_finish(p_id);
    return 'finished';
  end if;

  if h.status = 'voting' then
    select count(*) filter (where last_output_at is not null) into with_output
      from public.hx_players where hackathon_id = p_id and left_at is null;
    -- A player can vote if someone other than themself built something.
    select count(*) into voters from public.hx_players p
     where p.hackathon_id = p_id and p.left_at is null
       and (with_output - case when p.last_output_at is not null then 1 else 0 end) > 0;
    select count(*) into cast_votes from public.hx_votes v
     where v.hackathon_id = p_id
       and exists (select 1 from public.hx_players p
                    where p.hackathon_id = p_id and p.user_id = v.voter_id and p.left_at is null);

    if now() >= h.voting_ends_at or cast_votes >= voters then
      perform hx_finish(p_id);
      return 'finished';
    end if;
  end if;

  return h.status;
end;
$$;
revoke all on function public.hx_advance(uuid) from public, anon;
grant execute on function public.hx_advance(uuid) to authenticated;

-- Published builds remember the build they continued.
create or replace function public.hx_publish_builds(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.hx_builds (hackathon_id, user_id, display_name, objective, objective_kind,
                                prompts, html, practice, place, players, created_at, parent_id)
  select p.hackathon_id, p.user_id, p.display_name, h.objective, h.objective_kind,
         coalesce((select array_agg(q.prompt order by q.n) from public.hx_prompts q
                    where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done'), '{}'),
         (select q.output_html from public.hx_prompts q
           where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null
           order by q.n desc limit 1),
         h.max_players = 1, p.place,
         (select count(*) from public.hx_players x where x.hackathon_id = p_id),
         coalesce(h.finished_at, now()),
         h.base_build_id
    from public.hx_players p
    join public.hx_hackathons h on h.id = p.hackathon_id
   where p.hackathon_id = p_id
     and exists (select 1 from public.hx_prompts q
                  where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null)
  on conflict (hackathon_id, user_id) do nothing;
end;
$$;
revoke all on function public.hx_publish_builds(uuid) from public, anon, authenticated;
