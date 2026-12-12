-- Already applied to the live project.
-- Story points on a Fibonacci scale up to 8; empty means not estimated.
alter table public.work_items add column if not exists points smallint check (points in (1, 2, 3, 5, 8));
alter table public.requests add column if not exists points smallint check (points in (1, 2, 3, 5, 8));
