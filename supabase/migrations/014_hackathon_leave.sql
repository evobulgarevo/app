-- Players can leave a hackathon at any time, not only before it starts.
-- Leaving a live game (or the vote) marks the player as gone instead of
-- deleting them, so the game's history stays intact. Someone who left
-- cannot prompt or vote, is not voted on, placed or published, and the
-- game no longer counts as theirs, so they can start another one.
-- When the last player leaves a live game, it is cancelled.

alter table public.hx_players add column if not exists left_at timestamptz;

-- The room this user is in right now (waiting or live), if any.
create or replace function public.hx_my_active()
returns uuid language sql stable security definer set search_path = public as $$
  select h.id from public.hx_hackathons h
  join public.hx_players pl on pl.hackathon_id = h.id
  where pl.user_id = auth.uid() and pl.left_at is null and h.status in ('waiting', 'live')
  order by h.created_at desc limit 1;
$$;

create or replace function public.hx_leave(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h public.hx_hackathons;
begin
  select * into h from public.hx_hackathons where id = p_id for update;
  if not found then return; end if;

  if h.status = 'waiting' then
    delete from public.hx_players where hackathon_id = p_id and user_id = uid;
    if not exists (select 1 from public.hx_players where hackathon_id = p_id) then
      update public.hx_hackathons set status = 'cancelled', finished_at = now() where id = p_id;
    end if;
    return;
  end if;

  if h.status not in ('live', 'voting') then return; end if;

  update public.hx_players set left_at = now()
   where hackathon_id = p_id and user_id = uid and left_at is null;

  if h.status = 'live' and not exists (
    select 1 from public.hx_players where hackathon_id = p_id and left_at is null
  ) then
    update public.hx_hackathons set status = 'cancelled', finished_at = now(), ends_at = least(ends_at, now())
     where id = p_id;
    return;
  end if;

  -- The others may now all be done, or all have voted.
  perform hx_advance(p_id);
end;
$$;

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
    select count(*), bool_and(prompts_used >= h.prompt_limit), count(*) filter (where last_output_at is not null)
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

create or replace function public.hx_finish(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.hx_players p
     set votes = coalesce((select count(*) from public.hx_votes v
                            where v.hackathon_id = p_id and v.target_id = p.user_id), 0)
   where p.hackathon_id = p_id;

  -- Most votes wins; a tie goes to whoever finished their build first.
  -- Players with nothing built, and players who left, are not placed.
  with ranked as (
    select user_id, rank() over (order by votes desc, last_output_at asc) as r
      from public.hx_players
     where hackathon_id = p_id and last_output_at is not null and left_at is null
  )
  update public.hx_players p set place = ranked.r
    from ranked where p.hackathon_id = p_id and p.user_id = ranked.user_id;

  update public.hx_hackathons set status = 'finished', finished_at = now() where id = p_id;

  perform public.hx_publish_builds(p_id);
end;
$$;

-- Publish the final build of every player who stayed to the end.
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
         (select count(*) from public.hx_players x where x.hackathon_id = p_id and x.left_at is null),
         coalesce(h.finished_at, now())
    from public.hx_players p
    join public.hx_hackathons h on h.id = p.hackathon_id
   where p.hackathon_id = p_id and p.left_at is null
     and exists (select 1 from public.hx_prompts q
                  where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null)
  on conflict (hackathon_id, user_id) do nothing;
end;
$$;
revoke all on function public.hx_publish_builds(uuid) from public, anon, authenticated;

create or replace function public.hx_vote(p_id uuid, p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h public.hx_hackathons;
begin
  select * into h from public.hx_hackathons where id = p_id;
  if not found or h.status <> 'voting' then raise exception 'Voting is not open.'; end if;
  if not exists (select 1 from public.hx_players where hackathon_id = p_id and user_id = uid and left_at is null) then
    raise exception 'Only players in this hackathon can vote.';
  end if;
  if p_target = uid then raise exception 'You cannot vote for yourself.'; end if;
  if not exists (select 1 from public.hx_players
                  where hackathon_id = p_id and user_id = p_target
                    and last_output_at is not null and left_at is null) then
    raise exception 'That player has nothing to vote for.';
  end if;

  insert into public.hx_votes (hackathon_id, voter_id, target_id)
  values (p_id, uid, p_target)
  on conflict (hackathon_id, voter_id) do update set target_id = excluded.target_id, created_at = now();

  perform hx_advance(p_id);
end;
$$;

-- A player who left cannot spend prompts.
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
           (select x.output_html from public.hx_prompts x
             where x.hackathon_id = p_id and x.user_id = uid and x.status = 'done'
             order by x.n desc limit 1),
           h.objective, h.objective_kind, h.prompt_limit;
end;
$$;
