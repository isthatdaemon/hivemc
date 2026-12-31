-- Migration 015: Large Modpack Jobs, External URL Imports & S3-Compatible Storage (R2 / B2)
-- Run this in Supabase SQL Editor after migration 014.

-- 1. Optional metadata on public.servers for storage provider & external archive link
alter table public.servers
  add column if not exists storage_provider text default 'r2',
  add column if not exists external_archive_url text;

-- 2. Background modpack processing jobs table (tracks direct uploads & external URL imports)
create table if not exists public.modpack_jobs (
  id uuid primary key default gen_random_uuid(),
  server_id text not null references public.servers(id) on delete cascade,
  source_type text not null check (source_type in ('upload', 'external_url')),
  source_key text,
  source_url text,
  file_name text,
  target_version text,
  replace_existing boolean not null default false,
  upload_id text,
  status text not null default 'queued' check (
    status in (
      'uploading',
      'queued',
      'downloading',
      'extracting',
      'hashing',
      'uploading_files',
      'generating_manifest',
      'completed',
      'failed',
      'cancelled'
    )
  ),
  progress_percent integer not null default 0 check (progress_percent >= 0 and progress_percent <= 100),
  stage_message text,
  files_total integer not null default 0,
  files_done integer not null default 0,
  bytes_total bigint not null default 0,
  bytes_done bigint not null default 0,
  error_message text,
  created_by uuid references auth.users(id) on delete set null,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_modpack_jobs_server_created
  on public.modpack_jobs(server_id, created_at desc);

create index if not exists idx_modpack_jobs_status
  on public.modpack_jobs(status, created_at asc);

alter table public.modpack_jobs enable row level security;

drop policy if exists "modpack_jobs_admin_select" on public.modpack_jobs;
create policy "modpack_jobs_admin_select"
  on public.modpack_jobs
  for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and lower(coalesce(p.role, '')) in ('admin', 'super_admin', 'owner', 'developer')
    )
  );

drop policy if exists "modpack_jobs_admin_insert" on public.modpack_jobs;
create policy "modpack_jobs_admin_insert"
  on public.modpack_jobs
  for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and lower(coalesce(p.role, '')) in ('admin', 'super_admin', 'owner', 'developer')
    )
  );

drop policy if exists "modpack_jobs_admin_update" on public.modpack_jobs;
create policy "modpack_jobs_admin_update"
  on public.modpack_jobs
  for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and lower(coalesce(p.role, '')) in ('admin', 'super_admin', 'owner', 'developer')
    )
  );

-- Enable Realtime so the Admin Dashboard displays live progress updates automatically
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'modpack_jobs'
  ) then
    alter publication supabase_realtime add table public.modpack_jobs;
  end if;
end $$;
