create table if not exists public.portal_data (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.portal_data enable row level security;

-- Demo policies (open). Tighten for production.
create policy "portal_data_read" on public.portal_data for select using (true);
create policy "portal_data_insert" on public.portal_data for insert with check (true);
create policy "portal_data_update" on public.portal_data for update using (true) with check (true);
