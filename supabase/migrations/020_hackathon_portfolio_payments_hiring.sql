-- AI Prompt Hackathon: landing-page builds, uploads, $1 payments, portfolio
-- profiles, and companies that run hiring hackathons (added 2026-12-13).

-- ---------------------------------------------------------------------------
-- Builds: a landing-page story, uploads from outside the app, paid validations
-- ---------------------------------------------------------------------------
alter table public.hx_builds alter column hackathon_id drop not null;
alter table public.hx_builds add column if not exists tagline text;
alter table public.hx_builds add column if not exists story jsonb not null default '{}'::jsonb;
alter table public.hx_builds add column if not exists source text not null default 'hackathon';
alter table public.hx_builds add column if not exists external_url text;
alter table public.hx_builds add column if not exists paid int not null default 0;
alter table public.hx_builds add column if not exists hiring_id uuid;
alter table public.hx_builds drop constraint if exists hx_builds_source_check;
alter table public.hx_builds add constraint hx_builds_source_check check (source in ('hackathon', 'upload'));

-- The builder's own words for the landing page: a tagline and a story
-- ({problem, solution, audience, features: [{title, body}], cta_label, cta_url}).
create or replace function public.hx_update_story(p_build uuid, p_tagline text, p_story jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if length(coalesce(p_tagline, '')) > 160 then raise exception 'Keep the tagline under 160 characters.'; end if;
  if jsonb_typeof(coalesce(p_story, '{}'::jsonb)) <> 'object' then raise exception 'That story is not valid.'; end if;
  if length(coalesce(p_story, '{}'::jsonb)::text) > 16000 then raise exception 'That story is too long.'; end if;
  if coalesce(p_story->>'cta_url', '') <> '' and p_story->>'cta_url' !~* '^https?://' then
    raise exception 'The button link must start with http:// or https://.';
  end if;
  update public.hx_builds
     set tagline = nullif(trim(p_tagline), ''), story = coalesce(p_story, '{}'::jsonb)
   where id = p_build and user_id = uid;
  if not found then raise exception 'You can only edit your own builds.'; end if;
end;
$$;
revoke all on function public.hx_update_story(uuid, text, jsonb) from public, anon;
grant execute on function public.hx_update_story(uuid, text, jsonb) to authenticated;

-- Upload something built outside the app: an HTML file, a live link, or both.
create or replace function public.hx_upload_build(p_title text, p_kind text, p_tagline text, p_html text, p_url text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
  html text := nullif(p_html, '');
  url text := nullif(trim(coalesce(p_url, '')), '');
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Give your build a name.'; end if;
  if length(p_title) > 160 then raise exception 'Keep the name under 160 characters.'; end if;
  if coalesce(p_kind, '') not in ('landing', 'website', 'app', 'game', 'mockup') then raise exception 'Pick what kind of build it is.'; end if;
  if html is null and url is null then raise exception 'Add an HTML file or a link.'; end if;
  if html is not null and length(html) > 1500000 then raise exception 'That file is too big: keep it under 1.5 MB.'; end if;
  if url is not null and (url !~* '^https?://[^ ]+$' or length(url) > 500) then raise exception 'That link does not look right.'; end if;
  if length(coalesce(p_tagline, '')) > 160 then raise exception 'Keep the tagline under 160 characters.'; end if;
  if (select count(*) from public.hx_builds where user_id = uid and source = 'upload' and created_at > now() - interval '1 day') >= 20 then
    raise exception 'That is 20 uploads today. Try again tomorrow.';
  end if;

  insert into public.hx_builds (hackathon_id, user_id, display_name, objective, objective_kind, prompts, html,
                                practice, players, source, external_url, tagline)
  values (null, uid, hx_display_name(uid), trim(p_title), p_kind, '{}', coalesce(html, ''),
          true, 1, 'upload', url, nullif(trim(p_tagline), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.hx_upload_build(text, text, text, text, text) from public, anon;
grant execute on function public.hx_upload_build(text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- $1 payments: recorded by the server once Stripe confirms the payment
-- ---------------------------------------------------------------------------
create table if not exists public.hx_build_payments (
  id uuid primary key default gen_random_uuid(),
  build_id uuid not null references public.hx_builds(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  payer_name text,
  amount_cents int not null,
  currency text not null default 'usd',
  stripe_session_id text not null unique,
  created_at timestamptz not null default now()
);
alter table public.hx_build_payments enable row level security;
create index if not exists hx_build_payments_build on public.hx_build_payments(build_id, created_at desc);

alter table public.hx_activity drop constraint if exists hx_activity_kind_check;
alter table public.hx_activity add constraint hx_activity_kind_check
  check (kind in ('vote', 'comment', 'interest', 'pump', 'paid'));

-- Server only (service role): idempotent on the Stripe session.
create or replace function public.hx_record_payment(p_session text, p_build uuid, p_user uuid, p_amount int, p_currency text)
returns boolean language plpgsql security definer set search_path = public as $$
declare inserted int;
begin
  insert into public.hx_build_payments (build_id, user_id, payer_name, amount_cents, currency, stripe_session_id)
  values (p_build, p_user, case when p_user is null then null else hx_display_name(p_user) end, p_amount, coalesce(p_currency, 'usd'), p_session)
  on conflict (stripe_session_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return false; end if;
  update public.hx_builds set paid = paid + 1 where id = p_build;
  if p_user is not null then perform hx_notify(p_build, p_user, 'paid', null); end if;
  if p_user is null then
    insert into public.hx_activity (user_id, actor_name, kind, build_id, build_title)
    select b.user_id, 'Someone', 'paid', b.id, b.objective from public.hx_builds b where b.id = p_build;
  end if;
  return true;
end;
$$;
revoke all on function public.hx_record_payment(text, uuid, uuid, int, text) from public, anon, authenticated;
grant execute on function public.hx_record_payment(text, uuid, uuid, int, text) to service_role;

-- Who paid, for the builder (and the payer can see their own).
create or replace function public.hx_build_payers(p_build uuid, p_limit int default 30)
returns table (user_id uuid, display_name text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, coalesce(p.payer_name, 'Someone'), p.created_at, p.user_id = auth.uid()
    from public.hx_build_payments p
    join public.hx_builds b on b.id = p.build_id
   where p.build_id = p_build and (b.user_id = auth.uid() or p.user_id = auth.uid() or not b.hidden)
   order by p.created_at desc
   limit greatest(1, least(p_limit, 100));
$$;
grant execute on function public.hx_build_payers(uuid, int) to anon, authenticated;

-- The leaderboard's demand column now counts real $1 payments.
create or replace function public.hx_leaderboard(p_limit integer default 50)
returns table(user_id uuid, display_name text, votes bigint, builds bigint, wins bigint, interest bigint, rank bigint)
language sql stable security definer set search_path = public as $$
  with t as (
    select b.user_id,
           (array_agg(b.display_name order by b.created_at desc))[1] as display_name,
           coalesce(sum(b.likes), 0) as votes,
           count(*) as builds,
           count(*) filter (where b.place = 1 and b.players > 1) as wins,
           coalesce(sum(b.paid), 0) as interest,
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

-- ---------------------------------------------------------------------------
-- Portfolio profiles
-- ---------------------------------------------------------------------------
create table if not exists public.hx_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  headline text,
  bio text,
  location text,
  links jsonb not null default '{}'::jsonb,
  roles text[] not null default '{}',
  open_to_work boolean not null default false,
  pinned uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.hx_profiles enable row level security;
drop policy if exists hx_profiles_read on public.hx_profiles;
create policy hx_profiles_read on public.hx_profiles for select to anon, authenticated using (true);
grant select on public.hx_profiles to anon, authenticated;

create or replace function public.hx_save_profile(p_headline text, p_bio text, p_location text, p_links jsonb,
                                                  p_roles text[], p_open boolean, p_pinned uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k text; v text;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if length(coalesce(p_headline, '')) > 120 then raise exception 'Keep the headline under 120 characters.'; end if;
  if length(coalesce(p_bio, '')) > 800 then raise exception 'Keep the bio under 800 characters.'; end if;
  if length(coalesce(p_location, '')) > 80 then raise exception 'Keep the location short.'; end if;
  if jsonb_typeof(coalesce(p_links, '{}'::jsonb)) <> 'object' then raise exception 'Those links are not valid.'; end if;
  for k, v in select * from jsonb_each_text(coalesce(p_links, '{}'::jsonb)) loop
    if k not in ('website', 'linkedin', 'github', 'x') then raise exception 'Unknown link.'; end if;
    if v <> '' and (v !~* '^https?://[^ ]+$' or length(v) > 300) then raise exception 'Links must start with https://.'; end if;
  end loop;
  if coalesce(array_length(p_roles, 1), 0) > 6 then raise exception 'Pick up to 6 roles.'; end if;
  if coalesce(array_length(p_pinned, 1), 0) > 3 then raise exception 'Pin up to 3 builds.'; end if;
  if exists (select 1 from unnest(coalesce(p_pinned, '{}')) pid
              where not exists (select 1 from public.hx_builds b where b.id = pid and b.user_id = uid and not b.hidden)) then
    raise exception 'You can only pin your own builds in the feed.';
  end if;

  insert into public.hx_profiles (user_id, headline, bio, location, links, roles, open_to_work, pinned, updated_at)
  values (uid, nullif(trim(p_headline), ''), nullif(trim(p_bio), ''), nullif(trim(p_location), ''),
          coalesce(p_links, '{}'::jsonb), coalesce(p_roles, '{}'), coalesce(p_open, false), coalesce(p_pinned, '{}'), now())
  on conflict (user_id) do update
     set headline = excluded.headline, bio = excluded.bio, location = excluded.location, links = excluded.links,
         roles = excluded.roles, open_to_work = excluded.open_to_work, pinned = excluded.pinned, updated_at = now();
end;
$$;
revoke all on function public.hx_save_profile(text, text, text, jsonb, text[], boolean, uuid[]) from public, anon;
grant execute on function public.hx_save_profile(text, text, text, jsonb, text[], boolean, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Companies (the paid tier) and hiring hackathons
-- ---------------------------------------------------------------------------
create table if not exists public.hx_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'trial' check (plan in ('trial', 'team')),
  stripe_customer text,
  stripe_subscription text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.hx_company_members (
  company_id uuid not null references public.hx_companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'recruiter' check (role in ('owner', 'recruiter')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
create table if not exists public.hx_hiring (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.hx_companies(id) on delete cascade,
  role_title text not null,
  role_kind text not null default 'builder' check (role_kind in ('product', 'developer', 'designer', 'builder', 'other')),
  build_kind text not null default 'app' check (build_kind in ('landing', 'website', 'app', 'game', 'mockup')),
  objective text not null,
  brief text,
  prompt_limit int not null default 5 check (prompt_limit between 1 and 20),
  time_limit_seconds int not null default 600 check (time_limit_seconds between 60 and 3600),
  code text not null unique,
  open boolean not null default true,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.hx_hiring_reviews (
  hiring_id uuid not null references public.hx_hiring(id) on delete cascade,
  candidate_id uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  score int check (score between 1 and 5),
  note text,
  updated_at timestamptz not null default now(),
  primary key (hiring_id, candidate_id, reviewer_id)
);
alter table public.hx_hackathons add column if not exists hiring_id uuid references public.hx_hiring(id) on delete set null;
create index if not exists hx_hackathons_hiring on public.hx_hackathons(hiring_id) where hiring_id is not null;
alter table public.hx_builds drop constraint if exists hx_builds_hiring_id_fkey;
alter table public.hx_builds add constraint hx_builds_hiring_id_fkey foreign key (hiring_id) references public.hx_hiring(id) on delete set null;

alter table public.hx_companies enable row level security;
alter table public.hx_company_members enable row level security;
alter table public.hx_hiring enable row level security;
alter table public.hx_hiring_reviews enable row level security;

create or replace function public.hx_is_member(p_company uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.hx_company_members m where m.company_id = p_company and m.user_id = auth.uid());
$$;

drop policy if exists hx_companies_read on public.hx_companies;
create policy hx_companies_read on public.hx_companies for select to authenticated using (hx_is_member(id));
drop policy if exists hx_company_members_read on public.hx_company_members;
create policy hx_company_members_read on public.hx_company_members for select to authenticated using (hx_is_member(company_id));
drop policy if exists hx_hiring_read on public.hx_hiring;
create policy hx_hiring_read on public.hx_hiring for select to authenticated using (hx_is_member(company_id));
drop policy if exists hx_hiring_reviews_read on public.hx_hiring_reviews;
create policy hx_hiring_reviews_read on public.hx_hiring_reviews for select to authenticated
  using (exists (select 1 from public.hx_hiring h where h.id = hiring_id and hx_is_member(h.company_id)));
grant select on public.hx_companies, public.hx_company_members, public.hx_hiring, public.hx_hiring_reviews to authenticated;

create or replace function public.hx_create_company(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); new_id uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(p_name) > 80 then raise exception 'Give your company a name.'; end if;
  if (select count(*) from public.hx_companies where created_by = uid) >= 3 then raise exception 'You already have 3 companies.'; end if;
  insert into public.hx_companies (name, created_by) values (trim(p_name), uid) returning id into new_id;
  insert into public.hx_company_members (company_id, user_id, role) values (new_id, uid, 'owner');
  return new_id;
end;
$$;
revoke all on function public.hx_create_company(text) from public, anon;
grant execute on function public.hx_create_company(text) to authenticated;

-- Trial companies get one open challenge and 5 candidates; Team is unlimited.
create or replace function public.hx_create_hiring(p_company uuid, p_role_title text, p_role_kind text, p_build_kind text,
                                                   p_objective text, p_brief text, p_prompt_limit int, p_time_limit_seconds int)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c public.hx_companies; new_id uuid; new_code text;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if not hx_is_member(p_company) then raise exception 'You are not on that company''s team.'; end if;
  select * into c from public.hx_companies where id = p_company;
  if c.plan = 'trial' and (select count(*) from public.hx_hiring where company_id = p_company and open) >= 1 then
    raise exception 'The free trial has one open challenge. Close it or upgrade to Team.';
  end if;
  if length(trim(coalesce(p_role_title, ''))) < 2 then raise exception 'Name the role you are hiring for.'; end if;
  if length(trim(coalesce(p_objective, ''))) < 10 then raise exception 'Write the challenge candidates will build.'; end if;
  if length(p_objective) > 600 or length(coalesce(p_brief, '')) > 2000 then raise exception 'That challenge is too long.'; end if;
  loop
    new_code := lower(substr(md5(gen_random_uuid()::text), 1, 8));
    exit when not exists (select 1 from public.hx_hiring where code = new_code);
  end loop;
  insert into public.hx_hiring (company_id, role_title, role_kind, build_kind, objective, brief, prompt_limit, time_limit_seconds, code, created_by)
  values (p_company, trim(p_role_title), coalesce(p_role_kind, 'builder'), coalesce(p_build_kind, 'app'), trim(p_objective),
          nullif(trim(p_brief), ''), coalesce(p_prompt_limit, 5), coalesce(p_time_limit_seconds, 600), new_code, uid)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.hx_create_hiring(uuid, text, text, text, text, text, int, int) from public, anon;
grant execute on function public.hx_create_hiring(uuid, text, text, text, text, text, int, int) to authenticated;

create or replace function public.hx_set_hiring_open(p_hiring uuid, p_open boolean)
returns void language plpgsql security definer set search_path = public as $$
declare h public.hx_hiring; c public.hx_companies;
begin
  select * into h from public.hx_hiring where id = p_hiring;
  if not found or not hx_is_member(h.company_id) then raise exception 'You are not on that company''s team.'; end if;
  select * into c from public.hx_companies where id = h.company_id;
  if p_open and c.plan = 'trial' and (select count(*) from public.hx_hiring where company_id = h.company_id and open and id <> p_hiring) >= 1 then
    raise exception 'The free trial has one open challenge. Close the other or upgrade to Team.';
  end if;
  update public.hx_hiring set open = p_open where id = p_hiring;
end;
$$;
grant execute on function public.hx_set_hiring_open(uuid, boolean) to authenticated;

-- What a candidate sees before starting.
create or replace function public.hx_hiring_public(p_code text)
returns table (id uuid, company text, role_title text, role_kind text, build_kind text, brief text,
               prompt_limit int, time_limit_seconds int, open boolean, attempt uuid)
language sql stable security definer set search_path = public as $$
  select h.id, c.name, h.role_title, h.role_kind, h.build_kind, h.brief, h.prompt_limit, h.time_limit_seconds, h.open,
         (select x.id from public.hx_hackathons x where x.hiring_id = h.id and x.creator_id = auth.uid() limit 1)
    from public.hx_hiring h join public.hx_companies c on c.id = h.company_id
   where h.code = lower(trim(p_code));
$$;
grant execute on function public.hx_hiring_public(text) to anon, authenticated;

-- A candidate starts: one solo run per candidate, same challenge for everyone.
create or replace function public.hx_hiring_start(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h public.hx_hiring; c public.hx_companies; new_id uuid; existing uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select * into h from public.hx_hiring where code = lower(trim(p_code));
  if not found then raise exception 'That challenge link is not valid.'; end if;
  select x.id into existing from public.hx_hackathons x where x.hiring_id = h.id and x.creator_id = uid limit 1;
  if existing is not null then return existing; end if;
  if not h.open then raise exception 'This challenge is closed.'; end if;
  select * into c from public.hx_companies where id = h.company_id;
  if c.plan = 'trial' and (select count(*) from public.hx_hackathons where hiring_id = h.id) >= 5 then
    raise exception 'This challenge is full. Ask the company for a new link.';
  end if;
  if hx_my_active() is not null then raise exception 'You are already in a hackathon. Finish or leave it first.'; end if;

  insert into public.hx_hackathons (creator_id, prompt_limit, time_limit_seconds, max_players, category, hiring_id)
  values (uid, h.prompt_limit, h.time_limit_seconds, 1, 'any', h.id)
  returning id into new_id;
  insert into public.hx_players (hackathon_id, user_id, display_name) values (new_id, uid, hx_display_name(uid));
  perform hx_start(new_id);
  return new_id;
end;
$$;
revoke all on function public.hx_hiring_start(text) from public, anon;
grant execute on function public.hx_hiring_start(text) to authenticated;

-- hx_start: a hiring run uses the company's challenge.
create or replace function public.hx_start(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.hx_hackathons;
  b public.hx_builds;
  hr public.hx_hiring;
  o record;
begin
  select * into h from public.hx_hackathons where id = p_id;
  if h.hiring_id is not null then
    select * into hr from public.hx_hiring where id = h.hiring_id;
    update public.hx_hackathons
       set status = 'live', objective = hr.objective, objective_kind = hr.build_kind,
           started_at = now(), ends_at = now() + make_interval(secs => h.time_limit_seconds)
     where id = p_id;
    return;
  end if;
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

-- Hiring builds stay private: hidden from the feed, visible to the candidate and the company.
create or replace function public.hx_publish_builds(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.hx_builds (hackathon_id, user_id, display_name, objective, objective_kind,
                                prompts, html, practice, place, players, created_at, parent_id, hidden, hiring_id)
  select p.hackathon_id, p.user_id, p.display_name, h.objective, h.objective_kind,
         coalesce((select array_agg(q.prompt order by q.n) from public.hx_prompts q
                    where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done'), '{}'),
         (select q.output_html from public.hx_prompts q
           where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null
           order by q.n desc limit 1),
         h.max_players = 1, p.place,
         (select count(*) from public.hx_players x where x.hackathon_id = p_id),
         coalesce(h.finished_at, now()),
         h.base_build_id,
         h.hiring_id is not null,
         h.hiring_id
    from public.hx_players p
    join public.hx_hackathons h on h.id = p.hackathon_id
   where p.hackathon_id = p_id
     and exists (select 1 from public.hx_prompts q
                  where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null)
  on conflict (hackathon_id, user_id) do nothing;
end;
$$;

create or replace function public.hx_set_build_hidden(p_build uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not p_hidden and exists (select 1 from public.hx_builds where id = p_build and hiring_id is not null) then
    raise exception 'Hiring challenge builds stay private to you and the company.';
  end if;
  update public.hx_builds set hidden = p_hidden where id = p_build and user_id = auth.uid();
  if not found then raise exception 'You can only change your own builds.'; end if;
end;
$$;

-- Everything the company needs to compare candidates.
create or replace function public.hx_hiring_candidates(p_hiring uuid)
returns table (hackathon_id uuid, user_id uuid, display_name text, status text, started_at timestamptz,
               ends_at timestamptz, done_at timestamptz, prompts_used int, prompts text[], html text,
               seconds_used int, score numeric, my_score int, my_note text, reviews int)
language plpgsql stable security definer set search_path = public as $$
declare h public.hx_hiring;
begin
  select * into h from public.hx_hiring where id = p_hiring;
  if not found or not hx_is_member(h.company_id) then raise exception 'You are not on that company''s team.'; end if;
  return query
  select x.id, p.user_id, p.display_name, x.status, x.started_at, x.ends_at, p.done_at, p.prompts_used,
         coalesce((select array_agg(q.prompt order by q.n) from public.hx_prompts q
                    where q.hackathon_id = x.id and q.user_id = p.user_id and q.status = 'done'), '{}'),
         (select q.output_html from public.hx_prompts q
           where q.hackathon_id = x.id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null
           order by q.n desc limit 1),
         greatest(0, extract(epoch from (coalesce(p.done_at, p.last_output_at, least(now(), x.ends_at)) - x.started_at)))::int,
         (select round(avg(r.score)::numeric, 1) from public.hx_hiring_reviews r where r.hiring_id = p_hiring and r.candidate_id = p.user_id),
         (select r.score from public.hx_hiring_reviews r where r.hiring_id = p_hiring and r.candidate_id = p.user_id and r.reviewer_id = auth.uid()),
         (select r.note from public.hx_hiring_reviews r where r.hiring_id = p_hiring and r.candidate_id = p.user_id and r.reviewer_id = auth.uid()),
         (select count(*)::int from public.hx_hiring_reviews r where r.hiring_id = p_hiring and r.candidate_id = p.user_id)
    from public.hx_hackathons x
    join public.hx_players p on p.hackathon_id = x.id
   where x.hiring_id = p_hiring
   order by x.started_at desc nulls last;
end;
$$;
grant execute on function public.hx_hiring_candidates(uuid) to authenticated;

create or replace function public.hx_rate_candidate(p_hiring uuid, p_candidate uuid, p_score int, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare h public.hx_hiring;
begin
  select * into h from public.hx_hiring where id = p_hiring;
  if not found or not hx_is_member(h.company_id) then raise exception 'You are not on that company''s team.'; end if;
  if p_score is not null and p_score not between 1 and 5 then raise exception 'Scores run from 1 to 5.'; end if;
  if length(coalesce(p_note, '')) > 2000 then raise exception 'Keep the note under 2,000 characters.'; end if;
  insert into public.hx_hiring_reviews (hiring_id, candidate_id, reviewer_id, score, note, updated_at)
  values (p_hiring, p_candidate, auth.uid(), p_score, nullif(trim(p_note), ''), now())
  on conflict (hiring_id, candidate_id, reviewer_id) do update set score = excluded.score, note = excluded.note, updated_at = now();
end;
$$;
grant execute on function public.hx_rate_candidate(uuid, uuid, int, text) to authenticated;

-- Server only (service role): Stripe billing moves a company between plans.
create or replace function public.hx_set_company_plan(p_company uuid, p_plan text, p_customer text, p_subscription text)
returns void language sql security definer set search_path = public as $$
  update public.hx_companies
     set plan = p_plan, stripe_customer = coalesce(p_customer, stripe_customer), stripe_subscription = coalesce(p_subscription, stripe_subscription)
   where id = p_company;
$$;
revoke all on function public.hx_set_company_plan(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.hx_set_company_plan(uuid, text, text, text) to service_role;
