-- Migration 015: Direct Self-Hosted Modpack ZIP URL Support
-- Run this in Supabase SQL Editor. No Cloudflare, R2, B2, or external storage needed.

alter table public.servers
  add column if not exists external_archive_url text,
  add column if not exists storage_provider text default 'external';
