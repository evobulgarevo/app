-- AI Prompt Hackathon (app.boffo.ai/ai-prompt-hackathon). Applied to Supabase on 2026-12-13.
--
-- Anyone signed in can create a hackathon: a prompt limit (1, 3, 5, 10...),
-- a time limit and a room size. Others join. When the room is full the
-- database picks one random objective for everyone and starts the clock.
-- Each player then spends their prompts; Claude builds the result.
-- When time runs out (or everyone has used every prompt) players vote,
-- and the most votes wins.
--
-- All state changes go through the functions below, so nobody can start
-- a room early, take extra prompts, write their own result or vote twice.
-- Safe to re-run.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.hx_hackathons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  creator_id uuid not null references auth.users(id) on delete cascade,
  prompt_limit int not null check (prompt_limit between 1 and 10),
  time_limit_seconds int not null check (time_limit_seconds between 60 and 3600),
  max_players int not null check (max_players between 2 and 20),
  category text not null default 'any'
    check (category in ('any', 'website', 'app', 'mockup', 'game', 'landing')),
  status text not null default 'waiting'
    check (status in ('waiting', 'live', 'voting', 'finished', 'cancelled')),
  objective text,
  objective_kind text,
  started_at timestamptz,
  ends_at timestamptz,
  voting_ends_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists hx_hackathons_status_idx on public.hx_hackathons (status, created_at desc);

create table if not exists public.hx_players (
  hackathon_id uuid not null references public.hx_hackathons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  joined_at timestamptz not null default now(),
  prompts_used int not null default 0,
  last_output_at timestamptz,
  votes int not null default 0,
  place int,
  primary key (hackathon_id, user_id)
);

create index if not exists hx_players_user_idx on public.hx_players (user_id);

create table if not exists public.hx_prompts (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hx_hackathons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  n int not null,
  prompt text not null,
  output_html text,
  status text not null default 'building' check (status in ('building', 'done')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (hackathon_id, user_id, n)
);

create table if not exists public.hx_votes (
  hackathon_id uuid not null references public.hx_hackathons(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  target_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (hackathon_id, voter_id)
);

-- Server-only settings. RLS on and no policies: no browser can read it.
create table if not exists public.hx_server (
  key text primary key,
  value text not null
);

alter table public.hx_hackathons enable row level security;
alter table public.hx_players enable row level security;
alter table public.hx_prompts enable row level security;
alter table public.hx_votes enable row level security;
alter table public.hx_server enable row level security;

-- ---------------------------------------------------------------------
-- Read access. Writes only through the functions below.
-- ---------------------------------------------------------------------
drop policy if exists hx_hackathons_read on public.hx_hackathons;
create policy hx_hackathons_read on public.hx_hackathons
  for select to authenticated using (true);

drop policy if exists hx_players_read on public.hx_players;
create policy hx_players_read on public.hx_players
  for select to authenticated using (true);

-- Your own prompts always; everyone's once building time is over,
-- so nobody can copy another player's work mid-game.
drop policy if exists hx_prompts_read on public.hx_prompts;
create policy hx_prompts_read on public.hx_prompts
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.hx_hackathons h
      where h.id = hackathon_id and h.status in ('voting', 'finished')
    )
  );

-- Your own vote always; everyone's once the hackathon is finished.
drop policy if exists hx_votes_read on public.hx_votes;
create policy hx_votes_read on public.hx_votes
  for select to authenticated using (
    voter_id = auth.uid()
    or exists (
      select 1 from public.hx_hackathons h
      where h.id = hackathon_id and h.status = 'finished'
    )
  );

-- Live updates for the lobby and rooms.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hx_hackathons'
  ) then
    alter publication supabase_realtime add table public.hx_hackathons;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hx_players'
  ) then
    alter publication supabase_realtime add table public.hx_players;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Objectives: a kind, a subject and a twist, picked at random.
-- ---------------------------------------------------------------------
create or replace function public.hx_pick(arr text[])
returns text language sql volatile as $$
  select arr[1 + floor(random() * array_length(arr, 1))::int];
$$;

create or replace function public.hx_make_objective(p_category text, out kind text, out objective text)
language plpgsql volatile set search_path = public as $$
declare
  twist text;
begin
  kind := case when p_category = 'any'
    then hx_pick(array['website', 'app', 'mockup', 'game', 'landing'])
    else p_category end;

  twist := hx_pick(array[
    'it must work on a phone screen as well as a laptop',
    'use only two colours plus black and white',
    'everything must fit on one screen with no scrolling',
    'include at least one delightful animation',
    'it must work in dark mode',
    'write every piece of text as if a pirate wrote it',
    'include a hidden easter egg',
    'make it feel like it is from 1999',
    'keep it brutally minimal',
    'it must have a working search or filter',
    'add a sound or visual surprise on the first click',
    'the main colour must be orange'
  ]);

  objective := case kind
    when 'website' then 'Build a website for ' || hx_pick(array[
      'a cat café on the Moon',
      'a neighbourhood bakery that only opens at midnight',
      'a dinosaur-themed dentist',
      'a library where you borrow people instead of books',
      'a time-travel tour agency',
      'a band of retired superheroes',
      'a plant hotel for when owners go on holiday',
      'the world''s slowest racing league',
      'a museum of lost socks',
      'an underwater wedding venue'
    ])
    when 'app' then 'Build a working web app that ' || hx_pick(array[
      'splits a restaurant bill between friends, tip included',
      'tracks how much water you drink in a day',
      'picks a random dinner idea from what is in your fridge',
      'runs a Pomodoro focus timer with stats',
      'turns a to-do list into a kanban board',
      'converts any recipe for a different number of people',
      'helps a team vote on where to go for lunch',
      'tracks your habits on a streak calendar',
      'generates a packing list for a trip',
      'lets you rate and rank movies you have watched'
    ])
    when 'mockup' then 'Design a high-fidelity mockup of ' || hx_pick(array[
      'a smart fridge home screen',
      'a banking app dashboard for teenagers',
      'a car''s dashboard for a self-driving taxi',
      'a fitness tracker app for dogs',
      'a ticket checkout for a space flight',
      'an email inbox for a medieval king',
      'a music player for a smartwatch',
      'a food delivery tracking screen',
      'a social network for houseplants',
      'a weather app for pirates'
    ])
    when 'game' then 'Build a playable browser game where ' || hx_pick(array[
      'you catch falling fruit in a basket',
      'you guide a paper plane through gaps',
      'you match pairs of hidden cards against the clock',
      'you type falling words before they land',
      'you dodge asteroids in a tiny spaceship',
      'you whack moles that pop up faster and faster',
      'you stack blocks as high as you can',
      'you guess a secret number with hot/cold hints',
      'you keep a balloon in the air by clicking it',
      'you race a snail against the computer'
    ])
    else 'Create a landing page for ' || hx_pick(array[
      'an umbrella that predicts the weather',
      'a subscription box of mystery socks',
      'an app that translates baby cries',
      'a self-folding laundry robot',
      'noise-cancelling earmuffs for cats',
      'a coffee mug that never goes cold',
      'a backpack with a built-in hammock',
      'an AI that writes your wedding speech',
      'glow-in-the-dark running shoes',
      'a smart pillow that ends snoring'
    ])
  end || '. Twist: ' || twist || '.';
end;
$$;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.hx_display_name(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    nullif(split_part(trim(p.name), '@', 1), ''),
    nullif(split_part(p.email, '@', 1), ''),
    nullif(split_part(u.email, '@', 1), ''),
    'Player'
  )
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = p_user;
$$;

-- The room this user is in right now (waiting or live), if any.
create or replace function public.hx_my_active()
returns uuid language sql stable security definer set search_path = public as $$
  select h.id from public.hx_hackathons h
  join public.hx_players pl on pl.hackathon_id = h.id
  where pl.user_id = auth.uid() and h.status in ('waiting', 'live')
  order by h.created_at desc limit 1;
$$;

-- Start the clock: one objective for everyone.
create or replace function public.hx_start(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.hx_hackathons;
  o record;
begin
  select * into h from public.hx_hackathons where id = p_id;
  select * into o from hx_make_objective(h.category);
  update public.hx_hackathons
     set status = 'live',
         objective = o.objective,
         objective_kind = o.kind,
         started_at = now(),
         ends_at = now() + make_interval(secs => h.time_limit_seconds)
   where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Create, join, leave, quick play
-- ---------------------------------------------------------------------
create or replace function public.hx_create(
  p_prompt_limit int, p_time_limit_seconds int, p_max_players int, p_category text default 'any'
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if hx_my_active() is not null then
    raise exception 'You are already in a hackathon. Finish or leave it first.';
  end if;

  insert into public.hx_hackathons (creator_id, prompt_limit, time_limit_seconds, max_players, category)
  values (uid, p_prompt_limit, p_time_limit_seconds, p_max_players, coalesce(p_category, 'any'))
  returning id into new_id;

  insert into public.hx_players (hackathon_id, user_id, display_name)
  values (new_id, uid, hx_display_name(uid));

  return new_id;
end;
$$;

create or replace function public.hx_join(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h public.hx_hackathons;
  n int;
  active uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;

  select * into h from public.hx_hackathons where id = p_id for update;
  if not found then raise exception 'That hackathon does not exist.'; end if;

  if exists (select 1 from public.hx_players where hackathon_id = p_id and user_id = uid) then
    return; -- already in
  end if;

  active := hx_my_active();
  if active is not null then
    raise exception 'You are already in a hackathon. Finish or leave it first.';
  end if;

  if h.status <> 'waiting' then raise exception 'This hackathon has already started.'; end if;

  select count(*) into n from public.hx_players where hackathon_id = p_id;
  if n >= h.max_players then raise exception 'This room is full.'; end if;

  insert into public.hx_players (hackathon_id, user_id, display_name)
  values (p_id, uid, hx_display_name(uid));

  if n + 1 >= h.max_players then
    perform hx_start(p_id);
  end if;
end;
$$;

create or replace function public.hx_leave(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h public.hx_hackathons;
begin
  select * into h from public.hx_hackathons where id = p_id for update;
  if not found then return; end if;
  if h.status <> 'waiting' then raise exception 'You can only leave before the hackathon starts.'; end if;

  delete from public.hx_players where hackathon_id = p_id and user_id = uid;

  if not exists (select 1 from public.hx_players where hackathon_id = p_id) then
    update public.hx_hackathons set status = 'cancelled', finished_at = now() where id = p_id;
  end if;
end;
$$;

-- Join the oldest open room with these settings, or open a new one.
create or replace function public.hx_quick_play(
  p_prompt_limit int, p_time_limit_seconds int, p_max_players int default 4
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  target uuid;
  active uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  active := hx_my_active();
  if active is not null then return active; end if;

  select h.id into target
    from public.hx_hackathons h
   where h.status = 'waiting'
     and h.prompt_limit = p_prompt_limit
     and h.time_limit_seconds = p_time_limit_seconds
     and h.max_players = p_max_players
     and h.category = 'any'
     and (select count(*) from public.hx_players p where p.hackathon_id = h.id) < h.max_players
   order by h.created_at
   limit 1;

  if target is not null then
    perform hx_join(target);
    return target;
  end if;

  return hx_create(p_prompt_limit, p_time_limit_seconds, p_max_players, 'any');
end;
$$;

-- ---------------------------------------------------------------------
-- Moving the game along: live -> voting -> finished.
-- Anyone in the room can call it; it only acts when the time is right.
-- ---------------------------------------------------------------------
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
      from public.hx_players where hackathon_id = p_id;

    -- Builds that are still running get up to 3 minutes after the bell.
    select count(*) into building from public.hx_prompts
     where hackathon_id = p_id and status = 'building' and created_at > now() - interval '3 minutes';

    if building > 0 then return h.status; end if;
    if not (now() >= h.ends_at or done_all) then return h.status; end if;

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
      from public.hx_players where hackathon_id = p_id;
    -- A player can vote if someone other than themself built something.
    select count(*) into voters from public.hx_players p
     where p.hackathon_id = p_id
       and (with_output - case when p.last_output_at is not null then 1 else 0 end) > 0;
    select count(*) into cast_votes from public.hx_votes where hackathon_id = p_id;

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
  -- Players with nothing built are not placed.
  with ranked as (
    select user_id,
           rank() over (order by votes desc, last_output_at asc) as r
      from public.hx_players
     where hackathon_id = p_id and last_output_at is not null
  )
  update public.hx_players p set place = ranked.r
    from ranked where p.hackathon_id = p_id and p.user_id = ranked.user_id;

  update public.hx_hackathons set status = 'finished', finished_at = now() where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Prompts. The app server reserves a prompt for the signed-in player,
-- asks Claude to build, then saves the result with a server secret.
-- ---------------------------------------------------------------------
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

-- p_html null means the build failed: the prompt is given back.
create or replace function public.hx_complete_prompt(p_secret text, p_prompt_id uuid, p_html text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  pr public.hx_prompts;
begin
  -- The app server saves with the Supabase service key; local development uses a secret.
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and not exists (
    select 1 from public.hx_server
     where key like 'complete_secret_sha256%'
       and value = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
  ) then
    raise exception 'Not allowed.';
  end if;

  select * into pr from public.hx_prompts where id = p_prompt_id for update;
  if not found or pr.status <> 'building' then return; end if;

  if p_html is null then
    delete from public.hx_prompts where id = p_prompt_id;
    update public.hx_players set prompts_used = greatest(prompts_used - 1, 0)
     where hackathon_id = pr.hackathon_id and user_id = pr.user_id;
  else
    update public.hx_prompts set output_html = p_html, status = 'done', completed_at = now()
     where id = p_prompt_id;
    update public.hx_players set last_output_at = now()
     where hackathon_id = pr.hackathon_id and user_id = pr.user_id;
  end if;

  perform hx_advance(pr.hackathon_id);
end;
$$;

-- ---------------------------------------------------------------------
-- Voting
-- ---------------------------------------------------------------------
create or replace function public.hx_vote(p_id uuid, p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h public.hx_hackathons;
begin
  select * into h from public.hx_hackathons where id = p_id;
  if not found or h.status <> 'voting' then raise exception 'Voting is not open.'; end if;
  if not exists (select 1 from public.hx_players where hackathon_id = p_id and user_id = uid) then
    raise exception 'Only players in this hackathon can vote.';
  end if;
  if p_target = uid then raise exception 'You cannot vote for yourself.'; end if;
  if not exists (select 1 from public.hx_players
                  where hackathon_id = p_id and user_id = p_target and last_output_at is not null) then
    raise exception 'That player has nothing to vote for.';
  end if;

  insert into public.hx_votes (hackathon_id, voter_id, target_id)
  values (p_id, uid, p_target)
  on conflict (hackathon_id, voter_id) do update set target_id = excluded.target_id, created_at = now();

  perform hx_advance(p_id);
end;
$$;

-- ---------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------
revoke all on function public.hx_pick(text[]) from public, anon, authenticated;
revoke all on function public.hx_make_objective(text) from public, anon, authenticated;
revoke all on function public.hx_display_name(uuid) from public, anon, authenticated;
revoke all on function public.hx_start(uuid) from public, anon, authenticated;
revoke all on function public.hx_finish(uuid) from public, anon, authenticated;

revoke all on function public.hx_my_active() from public, anon;
revoke all on function public.hx_create(int, int, int, text) from public, anon;
revoke all on function public.hx_join(uuid) from public, anon;
revoke all on function public.hx_leave(uuid) from public, anon;
revoke all on function public.hx_quick_play(int, int, int) from public, anon;
revoke all on function public.hx_advance(uuid) from public, anon;
revoke all on function public.hx_reserve_prompt(uuid, text) from public, anon;
revoke all on function public.hx_complete_prompt(text, uuid, text) from public, anon;
revoke all on function public.hx_vote(uuid, uuid) from public, anon;

grant execute on function public.hx_my_active() to authenticated;
grant execute on function public.hx_create(int, int, int, text) to authenticated;
grant execute on function public.hx_join(uuid) to authenticated;
grant execute on function public.hx_leave(uuid) to authenticated;
grant execute on function public.hx_quick_play(int, int, int) to authenticated;
grant execute on function public.hx_advance(uuid) to authenticated;
grant execute on function public.hx_reserve_prompt(uuid, text) to authenticated;
grant execute on function public.hx_complete_prompt(text, uuid, text) to authenticated, service_role;
grant execute on function public.hx_vote(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Solo practice (added 2026-12-13): a 1-player room starts the moment it
-- is created and finishes without a vote.
-- ---------------------------------------------------------------------
alter table public.hx_hackathons drop constraint if exists hx_hackathons_max_players_check;
alter table public.hx_hackathons add constraint hx_hackathons_max_players_check check (max_players between 1 and 20);

create or replace function public.hx_create(
  p_prompt_limit int, p_time_limit_seconds int, p_max_players int, p_category text default 'any'
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if hx_my_active() is not null then
    raise exception 'You are already in a hackathon. Finish or leave it first.';
  end if;

  insert into public.hx_hackathons (creator_id, prompt_limit, time_limit_seconds, max_players, category)
  values (uid, p_prompt_limit, p_time_limit_seconds, p_max_players, coalesce(p_category, 'any'))
  returning id into new_id;

  insert into public.hx_players (hackathon_id, user_id, display_name)
  values (new_id, uid, hx_display_name(uid));

  if p_max_players = 1 then
    perform hx_start(new_id);
  end if;

  return new_id;
end;
$$;
revoke all on function public.hx_create(int, int, int, text) from public, anon;
grant execute on function public.hx_create(int, int, int, text) to authenticated;
