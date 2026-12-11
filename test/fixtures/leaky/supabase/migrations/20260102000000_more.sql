create table public.notes (id uuid primary key, user_id uuid, body text);
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for select using ((select auth.uid()) = id);
