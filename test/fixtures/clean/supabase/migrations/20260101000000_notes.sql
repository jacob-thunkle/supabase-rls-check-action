create table public.notes (id uuid primary key, user_id uuid not null references auth.users, body text);
alter table public.notes enable row level security;
create policy "owners read notes" on public.notes for select using ((select auth.uid()) = user_id);
create policy "owners write notes" on public.notes for insert with check ((select auth.uid()) = user_id);
