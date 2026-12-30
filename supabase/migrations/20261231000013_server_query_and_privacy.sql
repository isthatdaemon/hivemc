-- ============================================================================
-- Hive Modded MC — Migration 013: Protected Server Connection Configs,
-- Live Minecraft Query Telemetry & Modpack Manifest Stats
-- ============================================================================

-- 1. Protected table for sensitive server connection & query credentials
--    STRICTLY locked via RLS to admin+ (and service_role backend queries).
--    Public website APIs and anonymous/player clients can NEVER read this table.
create table if not exists public.server_private_configs (
  server_id text primary key references public.servers(id) on delete cascade,
  server_host text,
  server_port integer not null default 25565,
  query_enabled boolean not null default true,
  query_port integer,
  query_mode text not null default 'slp'
    check (query_mode in ('slp', 'query', 'plugin_api')),
  plugin_api_url text,
  plugin_api_token text,
  proxy_connect_address text,
  updated_at timestamptz not null default now()
);

alter table public.server_private_configs enable row level security;

drop policy if exists "server_private_configs_admin_only" on public.server_private_configs;
create policy "server_private_configs_admin_only" on public.server_private_configs
  for all
  using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- 2. Safely migrate any existing host/port from public.servers into server_private_configs
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'servers' and column_name = 'server_host'
  ) then
    insert into public.server_private_configs (server_id, server_host, server_port, query_port)
    select
      id,
      server_host,
      coalesce(server_port, 25565),
      coalesce(server_port, 25565)
    from public.servers
    where coalesce(server_host, '') <> ''
    on conflict (server_id) do nothing;
  end if;
end $$;

-- 3. Add live telemetry & manifest summary cache columns to public.servers
alter table public.servers
  add column if not exists last_queried_at timestamptz,
  add column if not exists latency_ms integer,
  add column if not exists detected_version text,
  add column if not exists motd text,
  add column if not exists online_players_list jsonb not null default '[]'::jsonb,
  add column if not exists manifest_file_count integer not null default 0,
  add column if not exists manifest_total_bytes bigint not null default 0;
