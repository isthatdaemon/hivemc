-- ============================================================================
-- Hive Modded MC — Migration 012: Dynamic Launcher & Modpack File Integration
--
-- Extends public.servers with launcher-synced metadata (modpack version, loader
-- version, RAM requirements, port, auto-connect, enable/disable flag, manifest
-- version) and creates public.modpack_files + Storage bucket 'modpack-files'
-- for admin-managed mods, configs, resource packs, shader packs, and assets.
-- ============================================================================

-- 1. Extend public.servers for full dynamic launcher integration
alter table public.servers
  add column if not exists modpack_version text not null default '1.0.0',
  add column if not exists loader_version text,
  add column if not exists main_class text,
  add column if not exists min_ram_gb integer not null default 4,
  add column if not exists rec_ram_gb integer not null default 6,
  add column if not exists server_port integer not null default 25565,
  add column if not exists is_enabled boolean not null default true,
  add column if not exists auto_connect boolean not null default true,
  add column if not exists manifest_version text not null default '1.0.0',
  add column if not exists manifest_updated_at timestamptz not null default now();

-- 2. Create public.modpack_files table
create table if not exists public.modpack_files (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references public.servers(id) on delete cascade,
  file_path text not null,
  category text not null default 'mod'
    check (category in ('mod', 'config', 'resourcepack', 'shaderpack', 'library', 'asset', 'other')),
  storage_path text not null,
  file_url text not null,
  sha256 text not null,
  size_bytes bigint not null default 0,
  required boolean not null default true,
  is_active boolean not null default true,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (server_id, file_path)
);

create index if not exists idx_modpack_files_server_id on public.modpack_files(server_id);
create index if not exists idx_modpack_files_category on public.modpack_files(category);

alter table public.modpack_files enable row level security;

drop policy if exists "modpack_files_public_read" on public.modpack_files;
create policy "modpack_files_public_read" on public.modpack_files
  for select using (is_active = true);

drop policy if exists "modpack_files_admin_manage" on public.modpack_files;
create policy "modpack_files_admin_manage" on public.modpack_files
  for all
  using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- 3. Create public Storage bucket for modpack files (mods, configs, packs, assets)
insert into storage.buckets (id, name, public)
values ('modpack-files', 'modpack-files', true)
on conflict (id) do update set public = true;

drop policy if exists "modpack_files_storage_public_read" on storage.objects;
create policy "modpack_files_storage_public_read" on storage.objects
  for select using (bucket_id = 'modpack-files');

drop policy if exists "modpack_files_storage_admin_insert" on storage.objects;
create policy "modpack_files_storage_admin_insert" on storage.objects
  for insert with check (bucket_id = 'modpack-files' and public.has_role_at_least('admin'));

drop policy if exists "modpack_files_storage_admin_update" on storage.objects;
create policy "modpack_files_storage_admin_update" on storage.objects
  for update using (bucket_id = 'modpack-files' and public.has_role_at_least('admin'));

drop policy if exists "modpack_files_storage_admin_delete" on storage.objects;
create policy "modpack_files_storage_admin_delete" on storage.objects
  for delete using (bucket_id = 'modpack-files' and public.has_role_at_least('admin'));

-- 4. Enable Realtime on servers and modpack_files (idempotent)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'servers'
    ) then
      alter publication supabase_realtime add table public.servers;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'modpack_files'
    ) then
      alter publication supabase_realtime add table public.modpack_files;
    end if;
  end if;
end $$;
