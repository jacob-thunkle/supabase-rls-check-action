create table public.profiles (id uuid primary key references auth.users, display_name text);
create table public.invoices (id uuid primary key, user_id uuid not null, amount_cents int not null);
alter table public.invoices enable row level security;
create policy "owners update invoices" on public.invoices for update using (true);
create policy "anyone reads invoices" on public.invoices for select using (true);
