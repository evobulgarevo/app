-- Weekly leaderboards (added 2026-12-15). Weeks run Monday 00:00 to Sunday
-- 23:59 UTC. A builder's weekly score is the votes on the builds they
-- published that week; the top builder of a finished week is its champion.

create or replace function public.hx_leaderboard_week(p_start timestamptz, p_limit int default 100)
returns table(user_id uuid, display_name text, votes bigint, builds bigint, wins bigint, interest bigint, rank bigint,
              top_build uuid, top_title text)
language sql stable security definer set search_path = public as $$
  with w as (select date_trunc('week', p_start at time zone 'utc') at time zone 'utc' as s),
  t as (
    select b.user_id,
           (array_agg(b.display_name order by b.created_at desc))[1] as display_name,
           coalesce(sum(b.likes), 0) as votes,
           count(*) as builds,
           count(*) filter (where b.place = 1 and b.players > 1) as wins,
           coalesce(sum(b.paid), 0) as interest,
           (array_agg(b.id order by b.likes desc, b.created_at))[1] as top_build,
           (array_agg(coalesce(b.tagline, b.objective) order by b.likes desc, b.created_at))[1] as top_title,
           max(b.created_at) as last_at
      from public.hx_builds b, w
     where not b.hidden and b.created_at >= w.s and b.created_at < w.s + interval '7 days'
     group by b.user_id
  )
  select user_id, display_name, votes, builds, wins, interest,
         rank() over (order by votes desc, wins desc, builds desc), top_build, top_title
    from t
   order by votes desc, wins desc, builds desc, last_at desc
   limit greatest(1, least(p_limit, 200));
$$;
revoke all on function public.hx_leaderboard_week(timestamptz, int) from public;
grant execute on function public.hx_leaderboard_week(timestamptz, int) to anon, authenticated;

-- The champion of each finished week, newest first.
create or replace function public.hx_weekly_champions(p_weeks int default 12)
returns table(week_start timestamptz, user_id uuid, display_name text, votes bigint, builds bigint,
              top_build uuid, top_title text)
language sql stable security definer set search_path = public as $$
  with weeks as (
    select generate_series(
             date_trunc('week', now() at time zone 'utc') at time zone 'utc' - make_interval(weeks => greatest(1, least(p_weeks, 52))),
             date_trunc('week', now() at time zone 'utc') at time zone 'utc' - interval '7 days',
             interval '7 days') as s
  )
  select w.s, c.user_id, c.display_name, c.votes, c.builds, c.top_build, c.top_title
    from weeks w
    cross join lateral (select * from public.hx_leaderboard_week(w.s, 1)) c
   where c.votes > 0
   order by w.s desc;
$$;
revoke all on function public.hx_weekly_champions(int) from public;
grant execute on function public.hx_weekly_champions(int) to anon, authenticated;
