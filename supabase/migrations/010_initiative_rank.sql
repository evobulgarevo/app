-- Initiative priority for the roadmap. Lower rank comes first.
alter table public.work_items add column if not exists rank double precision;

-- Reordering alone is not an edit, so it does not count as a recent change.
create or replace function public.touch_work_item() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - 'rank' - 'updated_at') = (to_jsonb(old) - 'rank' - 'updated_at') then
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists touch_work_items on public.work_items;
create trigger touch_work_items before update on public.work_items for each row execute function public.touch_work_item();
