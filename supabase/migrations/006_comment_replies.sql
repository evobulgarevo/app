-- Threaded discussions with author names (applied to boffo-app on 2026-12-12).
alter table public.comments add column if not exists parent_id uuid references public.comments(id) on delete cascade;
alter table public.comments add constraint comments_author_profile_fkey foreign key (author_id) references public.profiles(id) on delete set null;
create index if not exists comments_target_idx on public.comments(target_type, target_id, created_at);
create index if not exists comments_parent_idx on public.comments(parent_id);
notify pgrst, 'reload schema';
