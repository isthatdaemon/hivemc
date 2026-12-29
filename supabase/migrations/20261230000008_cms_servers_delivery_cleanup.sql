-- ============================================================================
-- Hive Modded MC — Migration 008: Server Management, News CMS,
-- Founder Delivery Statuses ('cancelled'), Storage Buckets, & Safe Cleanup
--
-- BACKUP STRATEGY (run before applying):
--   In Supabase Dashboard -> Database -> Backups, verify a recent snapshot exists,
--   or run pg_dump for critical tables:
--     pg_dump -t public.profiles -t public.purchases -t public.purchase_deliveries \
--             -t public.punishments -t public.audit_logs "$DATABASE_URL" > backup.sql
--
-- ROLLBACK STRATEGY:
--   All ALTER TABLE additions use ADD COLUMN IF NOT EXISTS and preserve existing rows.
--   Obsolete support/bug tables were archived in Migration 007 into *_archive tables
--   (RLS-locked to Founder). To restore any archived table:
--     CREATE TABLE public.support_tickets AS TABLE public.support_tickets_archive;
-- ============================================================================

-- 1. Extend purchase_deliveries status constraint to include 'cancelled'
alter table public.purchase_deliveries
  drop constraint if exists purchase_deliveries_status_check;
alter table public.purchase_deliveries
  add constraint purchase_deliveries_status_check
  check (status in ('pending', 'processing', 'delivered', 'failed', 'cancelled', 'refunded'));

-- 2. Extend servers table for full admin management
--    NOTE: server_host / private connection details are stripped from public API responses.
alter table public.servers
  add column if not exists description_ka text not null default '',
  add column if not exists description_en text not null default '',
  add column if not exists description_ru text not null default '',
  add column if not exists modloader text not null default 'NeoForge',
  add column if not exists cover_image_url text,
  add column if not exists is_visible boolean not null default true,
  add column if not exists display_order integer not null default 0;

-- 3. Extend news_articles table for featured & scheduled publishing
alter table public.news_articles
  add column if not exists is_featured boolean not null default false,
  add column if not exists scheduled_for timestamptz;

-- 4. Create public Storage buckets for server cover images & news cover images
insert into storage.buckets (id, name, public)
values ('server-images', 'server-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('news-images', 'news-images', true)
on conflict (id) do nothing;

drop policy if exists "server_images_public_read" on storage.objects;
create policy "server_images_public_read" on storage.objects
  for select using (bucket_id = 'server-images');

drop policy if exists "server_images_admin_write" on storage.objects;
create policy "server_images_admin_write" on storage.objects
  for insert with check (bucket_id = 'server-images' and public.has_role_at_least('admin'));

drop policy if exists "server_images_admin_delete" on storage.objects;
create policy "server_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'server-images' and public.has_role_at_least('admin'));

drop policy if exists "news_images_public_read" on storage.objects;
create policy "news_images_public_read" on storage.objects
  for select using (bucket_id = 'news-images');

drop policy if exists "news_images_admin_write" on storage.objects;
create policy "news_images_admin_write" on storage.objects
  for insert with check (bucket_id = 'news-images' and public.has_role_at_least('admin'));

drop policy if exists "news_images_admin_delete" on storage.objects;
create policy "news_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'news-images' and public.has_role_at_least('admin'));

-- 5. Safe Cleanup of Obsolete Objects (from removed internal support / bug reporting)
--    Dependency check: drop child policies & objects only if they exist.
--    Preserves: profiles, wallets, wallet_transactions, purchases, purchase_deliveries,
--               delivery_logs, products, product_variants, ranks, player_ranks,
--               punishments, notifications, notification_recipients, servers,
--               news_articles, audit_logs, launcher_sessions, game_sessions, login_history.
drop policy if exists "bug_reports_storage_read" on storage.objects;
drop policy if exists "bug_reports_storage_upload" on storage.objects;
drop table if exists public.bug_report_messages cascade;
drop table if exists public.bug_reports cascade;
drop table if exists public.support_tickets cascade;

-- Note: Archive tables (bug_reports_archive, bug_report_messages_archive,
-- support_tickets_archive) remain intact and locked via RLS to Founder only.
-- Drop them manually only after exporting backups if you no longer need history.
