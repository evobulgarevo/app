-- The room clock stops while a build runs. When a prompt finishes (or fails),
-- the room's end moves back by the time the build took, capped at 3 minutes.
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

  -- Time spent building does not count against the clock.
  update public.hx_hackathons h
     set ends_at = h.ends_at + least(now() - pr.created_at, interval '3 minutes')
   where h.id = pr.hackathon_id and h.status = 'live' and h.ends_at is not null;

  perform hx_advance(pr.hackathon_id);
end;
$$;
