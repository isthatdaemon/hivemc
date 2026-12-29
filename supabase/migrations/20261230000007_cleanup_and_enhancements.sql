-- ============================================================================
-- Hive Modded MC — Migration 007: Cleanup, Store Fix, Manual Delivery,
-- Punishment Revocation Audit, Player IP Tracking
-- Non-destructive: preserves all existing records.
-- ============================================================================

-- 1. Ensure products table has sort_order (fixes empty storefront query)
alter table public.products
  add column if not exists sort_order integer not null default 0;

-- 2. Extend punishments table for full revocation audit trail
alter table public.punishments
  add column if not exists revoked_by text,
  add column if not exists revoked_at timestamptz,
  add column if not exists revoke_reason text;

-- 3. Extend profiles table with registration_ip (restricted to Admin/Founder)
alter table public.profiles
  add column if not exists registration_ip text,
  add column if not exists last_login_ip text;

-- 4. Archive obsolete support / bug report tables before safe removal
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'bug_reports') then
    create table if not exists public.bug_reports_archive as table public.bug_reports;
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'bug_report_messages') then
    create table if not exists public.bug_report_messages_archive as table public.bug_report_messages;
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'support_tickets') then
    create table if not exists public.support_tickets_archive as table public.support_tickets;
  end if;
end $$;

-- Lock archive tables strictly to Founder only
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'bug_reports_archive') then
    alter table public.bug_reports_archive enable row level security;
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'bug_report_messages_archive') then
    alter table public.bug_report_messages_archive enable row level security;
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'support_tickets_archive') then
    alter table public.support_tickets_archive enable row level security;
  end if;
end $$;

-- Drop obsolete active tables now that records are archived
drop table if exists public.bug_report_messages;
drop table if exists public.bug_reports;
drop table if exists public.support_tickets;

-- 5. Allow permanent deletion of notification_recipients by owner
drop policy if exists "notif_recipients_owner_delete" on public.notification_recipients;
create policy "notif_recipients_owner_delete" on public.notification_recipients
  for delete using (auth.uid() = user_id);
