-- ============================================================================
-- Hive Modded MC — Migration 009: Site Settings & Christmas Event Toggle
--
-- Stores global site feature flags (starting with `christmas_event`).
-- Public read access so visitors see changes immediately; write access is
-- strictly limited to Admin and Founder roles.
-- ============================================================================

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

alter table public.site_settings enable row level security;

-- Public read access for all visitors
drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read" on public.site_settings
  for select using (true);

-- Write access restricted to Admin and Founder
drop policy if exists "site_settings_admin_insert" on public.site_settings;
create policy "site_settings_admin_insert" on public.site_settings
  for insert with check (public.has_role_at_least('admin'));

drop policy if exists "site_settings_admin_update" on public.site_settings;
create policy "site_settings_admin_update" on public.site_settings
  for update using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

drop policy if exists "site_settings_admin_delete" on public.site_settings;
create policy "site_settings_admin_delete" on public.site_settings
  for delete using (public.has_role_at_least('admin'));

-- Seed default Christmas Event toggle (disabled by default)
insert into public.site_settings (key, value)
values ('christmas_event', '{"enabled": false}'::jsonb)
on conflict (key) do nothing;

-- Enable Realtime updates on site_settings so all connected visitors update instantly
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'site_settings'
  ) then
    alter publication supabase_realtime add table public.site_settings;
  end if;
end
$$;
