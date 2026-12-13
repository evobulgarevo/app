-- AI Prompt Hackathon: who voted for a build, newest first, for the build's page (added 2026-12-13).
create or replace function public.hx_build_voters(p_build uuid, p_limit int default 60)
returns table (user_id uuid, display_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.user_id, hx_display_name(v.user_id), v.created_at
    from public.hx_build_votes v
    join public.hx_builds b on b.id = v.build_id
   where v.build_id = p_build and (not b.hidden or b.user_id = auth.uid())
   order by v.created_at desc
   limit greatest(1, least(p_limit, 200));
$$;
revoke all on function public.hx_build_voters(uuid, int) from public;
grant execute on function public.hx_build_voters(uuid, int) to anon, authenticated;
