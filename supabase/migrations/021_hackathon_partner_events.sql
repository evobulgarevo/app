-- Partner hackathon events: a company (organiser, sponsor, community) runs a
-- public, branded hackathon on BOFFO_. Events reuse hx_hiring (mode 'event'):
-- one solo run per entrant, but entries are public, there is a schedule,
-- prizes, and the host picks winners.

alter table public.hx_hiring
  add column if not exists mode text not null default 'hiring' check (mode in ('hiring', 'event')),
  add column if not exists title text,
  add column if not exists tagline text,
  add column if not exists prizes jsonb not null default '[]'::jsonb,
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at timestamptz,
  add column if not exists website text,
  add column if not exists winners uuid[] not null default '{}';

create or replace function public.hx_create_event(
  p_company uuid, p_title text, p_tagline text, p_brief text, p_objective text, p_build_kind text,
  p_prompt_limit int, p_time_limit_seconds int, p_starts timestamptz, p_ends timestamptz,
  p_prizes jsonb, p_website text
) returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c public.hx_companies; new_id uuid; new_code text;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if not hx_is_member(p_company) then raise exception 'You are not on that company''s team.'; end if;
  select * into c from public.hx_companies where id = p_company;
  if c.plan = 'trial' and (select count(*) from public.hx_hiring where company_id = p_company and mode = 'event' and open) >= 1 then
    raise exception 'The free trial runs one hackathon at a time. Close it or upgrade to Team.';
  end if;
  if length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Give the hackathon a name.'; end if;
  if length(trim(coalesce(p_objective, ''))) < 10 then raise exception 'Write the challenge people will build.'; end if;
  if length(p_title) > 80 or length(coalesce(p_tagline, '')) > 160 or length(p_objective) > 600 or length(coalesce(p_brief, '')) > 2000 then
    raise exception 'Some of that is too long.';
  end if;
  if p_ends is not null and p_starts is not null and p_ends <= p_starts then raise exception 'The end has to be after the start.'; end if;
  if p_website is not null and p_website <> '' and p_website !~* '^https?://' then raise exception 'The website must start with http:// or https://'; end if;
  if jsonb_typeof(coalesce(p_prizes, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_prizes, '[]'::jsonb)) > 5 then
    raise exception 'Up to 5 prizes.';
  end if;
  loop
    new_code := lower(substr(md5(gen_random_uuid()::text), 1, 8));
    exit when not exists (select 1 from public.hx_hiring where code = new_code);
  end loop;
  insert into public.hx_hiring (company_id, mode, role_title, role_kind, build_kind, objective, brief, prompt_limit,
                                time_limit_seconds, code, created_by, title, tagline, prizes, starts_at, ends_at, website)
  values (p_company, 'event', trim(p_title), 'other', coalesce(p_build_kind, 'app'), trim(p_objective), nullif(trim(p_brief), ''),
          least(greatest(coalesce(p_prompt_limit, 5), 1), 20), least(greatest(coalesce(p_time_limit_seconds, 600), 60), 3600),
          new_code, uid, trim(p_title), nullif(trim(p_tagline), ''), coalesce(p_prizes, '[]'::jsonb), p_starts, p_ends,
          nullif(trim(p_website), ''))
  returning id into new_id;
  return new_id;
end; $$;

-- Everything the public event page needs, by its code.
create or replace function public.hx_event_public(p_code text)
returns table (id uuid, company text, title text, tagline text, brief text, objective text, build_kind text,
               prompt_limit int, time_limit_seconds int, open boolean, starts_at timestamptz, ends_at timestamptz,
               prizes jsonb, website text, winners uuid[], entrants bigint, attempt uuid, host boolean)
language sql stable security definer set search_path = public as $$
  select h.id, c.name, h.title, h.tagline, h.brief, h.objective, h.build_kind, h.prompt_limit, h.time_limit_seconds,
         h.open, h.starts_at, h.ends_at, h.prizes, h.website, h.winners,
         (select count(*) from public.hx_hackathons x where x.hiring_id = h.id),
         (select x.id from public.hx_hackathons x where x.hiring_id = h.id and x.creator_id = auth.uid() limit 1),
         hx_is_member(h.company_id)
    from public.hx_hiring h join public.hx_companies c on c.id = h.company_id
   where h.code = lower(trim(p_code)) and h.mode = 'event';
$$;

-- Open and upcoming public events, for the events list.
create or replace function public.hx_events_list(p_limit int default 30)
returns table (code text, company text, title text, tagline text, build_kind text, starts_at timestamptz,
               ends_at timestamptz, prizes jsonb, entrants bigint, open boolean)
language sql stable security definer set search_path = public as $$
  select h.code, c.name, h.title, h.tagline, h.build_kind, h.starts_at, h.ends_at, h.prizes,
         (select count(*) from public.hx_hackathons x where x.hiring_id = h.id), h.open
    from public.hx_hiring h join public.hx_companies c on c.id = h.company_id
   where h.mode = 'event'
   order by h.open desc, coalesce(h.ends_at, h.created_at + interval '30 days') desc
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- For a build page: which public event it was entered in.
create or replace function public.hx_event_of(p_hiring uuid)
returns table (code text, title text, company text)
language sql stable security definer set search_path = public as $$
  select h.code, h.title, c.name from public.hx_hiring h join public.hx_companies c on c.id = h.company_id
   where h.id = p_hiring and h.mode = 'event';
$$;

create or replace function public.hx_set_event_winners(p_event uuid, p_users uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare h public.hx_hiring;
begin
  select * into h from public.hx_hiring where id = p_event and mode = 'event';
  if not found or not hx_is_member(h.company_id) then raise exception 'You are not hosting that hackathon.'; end if;
  if coalesce(array_length(p_users, 1), 0) > 3 then raise exception 'Pick up to 3 winners.'; end if;
  update public.hx_hiring set winners = coalesce(p_users, '{}') where id = p_event;
end; $$;

-- Starting a run: events check their schedule and allow more entrants on trial.
create or replace function public.hx_hiring_start(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h public.hx_hiring; c public.hx_companies; new_id uuid; existing uuid; cap int;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select * into h from public.hx_hiring where code = lower(trim(p_code));
  if not found then raise exception 'That challenge link is not valid.'; end if;
  select x.id into existing from public.hx_hackathons x where x.hiring_id = h.id and x.creator_id = uid limit 1;
  if existing is not null then return existing; end if;
  if not h.open then raise exception 'This challenge is closed.'; end if;
  if h.mode = 'event' then
    if h.starts_at is not null and now() < h.starts_at then raise exception 'This hackathon has not started yet.'; end if;
    if h.ends_at is not null and now() > h.ends_at then raise exception 'This hackathon has ended.'; end if;
  end if;
  select * into c from public.hx_companies where id = h.company_id;
  cap := case when h.mode = 'event' then 25 else 5 end;
  if c.plan = 'trial' and (select count(*) from public.hx_hackathons where hiring_id = h.id) >= cap then
    raise exception 'This challenge is full.';
  end if;
  if hx_my_active() is not null then raise exception 'You are already in a hackathon. Finish or leave it first.'; end if;
  insert into public.hx_hackathons (creator_id, prompt_limit, time_limit_seconds, max_players, category, hiring_id)
  values (uid, h.prompt_limit, h.time_limit_seconds, 1, 'any', h.id)
  returning id into new_id;
  insert into public.hx_players (hackathon_id, user_id, display_name) values (new_id, uid, hx_display_name(uid));
  perform hx_start(new_id);
  return new_id;
end; $$;

-- Event entries are public; hiring entries stay private.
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
         coalesce((select hr.mode = 'hiring' from public.hx_hiring hr where hr.id = h.hiring_id), false),
         h.hiring_id
    from public.hx_players p
    join public.hx_hackathons h on h.id = p.hackathon_id
   where p.hackathon_id = p_id
     and exists (select 1 from public.hx_prompts q
                  where q.hackathon_id = p_id and q.user_id = p.user_id and q.status = 'done' and q.output_html is not null)
  on conflict (hackathon_id, user_id) do nothing;
end; $$;

grant execute on function public.hx_create_event(uuid, text, text, text, text, text, int, int, timestamptz, timestamptz, jsonb, text) to authenticated;
grant execute on function public.hx_event_public(text) to anon, authenticated;
grant execute on function public.hx_events_list(int) to anon, authenticated;
grant execute on function public.hx_event_of(uuid) to anon, authenticated;
grant execute on function public.hx_set_event_winners(uuid, uuid[]) to authenticated;
