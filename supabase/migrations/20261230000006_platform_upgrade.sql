-- ============================================================================
-- Hive Modded MC — Migration 006: Platform Upgrade
-- Legal, Auto Delivery, Product Variants, Purchase Limits, Rank Subscriptions,
-- Gifts, Realtime Notifications, and Bug Reporting System.
-- Non-destructive: preserves all existing records.
-- ============================================================================

-- 1. Extend products table non-destructively
alter table public.products
  add column if not exists purchase_type text not null default 'repeatable',
  add column if not exists discount_price_hc integer,
  add column if not exists target_server_id text,
  add column if not exists stock_quantity integer,
  add column if not exists max_per_player integer,
  add column if not exists available_from timestamptz,
  add column if not exists available_until timestamptz,
  add column if not exists duration_days integer,
  add column if not exists required_rank_id text,
  add column if not exists delivery_commands jsonb not null default '[]'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

alter table public.products drop constraint if exists products_purchase_type_check;
alter table public.products
  add constraint products_purchase_type_check
  check (purchase_type in ('one_time', 'repeatable', 'temporary', 'monthly', 'lifetime', 'limited'));

-- 2. product_variants (Monthly 30d & Lifetime pricing + independent discounts)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  label_ka text not null,
  label_en text not null,
  label_ru text not null,
  duration_type text not null check (duration_type in ('monthly', 'lifetime', 'temporary', 'one_time')),
  duration_days integer,
  price_hc integer not null check (price_hc >= 0),
  discount_price_hc integer check (discount_price_hc is null or discount_price_hc >= 0),
  price_gel numeric(10,2) not null default 0,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, duration_type)
);

alter table public.product_variants enable row level security;
drop policy if exists "variants_public_read" on public.product_variants;
create policy "variants_public_read" on public.product_variants
  for select using (is_active = true or public.has_role_at_least('admin'));
drop policy if exists "variants_admin_manage" on public.product_variants;
create policy "variants_admin_manage" on public.product_variants
  for all using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- 3. product_purchase_limits
create table if not exists public.product_purchase_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  purchase_count integer not null default 0,
  last_purchased_at timestamptz not null default now(),
  unique (user_id, product_id)
);

alter table public.product_purchase_limits enable row level security;
drop policy if exists "limits_owner_read" on public.product_purchase_limits;
create policy "limits_owner_read" on public.product_purchase_limits
  for select using (auth.uid() = user_id or public.has_role_at_least('admin'));

-- 4. purchase_deliveries (automatic fulfillment queue)
create table if not exists public.purchase_deliveries (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid references public.purchases(id) on delete set null,
  idempotency_key text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  username text not null,
  product_id text references public.products(id) on delete set null,
  item_name text not null,
  target_server_id text, -- null = network-wide
  delivery_type text not null default 'command',
  commands jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'processing', 'delivered', 'failed', 'refunded')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  last_error text,
  next_retry_at timestamptz not null default now(),
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deliveries_status_idx on public.purchase_deliveries (status, next_retry_at);
create index if not exists deliveries_player_idx on public.purchase_deliveries (player_uuid, status);

alter table public.purchase_deliveries enable row level security;
drop policy if exists "deliveries_owner_or_admin_read" on public.purchase_deliveries;
create policy "deliveries_owner_or_admin_read" on public.purchase_deliveries
  for select using (auth.uid() = user_id or public.has_role_at_least('admin'));
drop policy if exists "deliveries_admin_manage" on public.purchase_deliveries;
create policy "deliveries_admin_manage" on public.purchase_deliveries
  for all using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- 5. delivery_logs
create table if not exists public.delivery_logs (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.purchase_deliveries(id) on delete cascade,
  server_id text,
  status text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists delivery_logs_delivery_idx on public.delivery_logs (delivery_id, created_at desc);

alter table public.delivery_logs enable row level security;
drop policy if exists "delivery_logs_admin_read" on public.delivery_logs;
create policy "delivery_logs_admin_read" on public.delivery_logs
  for select using (public.has_role_at_least('admin'));

-- 6. player_entitlements
create table if not exists public.player_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  product_id text references public.products(id) on delete set null,
  entitlement_key text not null,
  server_id text,
  is_active boolean not null default true,
  granted_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists entitlements_user_idx on public.player_entitlements (user_id, is_active);

alter table public.player_entitlements enable row level security;
drop policy if exists "entitlements_owner_or_staff_read" on public.player_entitlements;
create policy "entitlements_owner_or_staff_read" on public.player_entitlements
  for select using (auth.uid() = user_id or public.has_role_at_least('support'));

-- 7. rank_subscriptions
create table if not exists public.rank_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  rank_id text not null references public.ranks(id) on delete restrict,
  duration_type text not null check (duration_type in ('monthly', 'lifetime', 'temporary')),
  status text not null default 'active' check (status in ('active', 'expired', 'revoked')),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  reminded_at timestamptz,
  renewed_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists rank_subs_user_idx on public.rank_subscriptions (user_id, status);
create index if not exists rank_subs_expiry_idx on public.rank_subscriptions (status, expires_at);

alter table public.rank_subscriptions enable row level security;
drop policy if exists "rank_subs_owner_or_staff_read" on public.rank_subscriptions;
create policy "rank_subs_owner_or_staff_read" on public.rank_subscriptions
  for select using (auth.uid() = user_id or public.has_role_at_least('support'));

-- 8. gifts
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null default 'Hive Team',
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  recipient_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  item_type text not null check (item_type in ('rank', 'coins', 'product', 'cosmetic')),
  item_id text,
  item_name text not null,
  amount integer not null default 1,
  message text,
  created_at timestamptz not null default now()
);

create index if not exists gifts_recipient_idx on public.gifts (recipient_id, created_at desc);

alter table public.gifts enable row level security;
drop policy if exists "gifts_owner_or_staff_read" on public.gifts;
create policy "gifts_owner_or_staff_read" on public.gifts
  for select using (auth.uid() = recipient_id or auth.uid() = sender_id or public.has_role_at_least('support'));

-- 9. notifications & notification_recipients (Realtime enabled)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'announcement' check (
    category in ('purchase', 'delivery', 'coins', 'gift', 'rank', 'punishment', 'support', 'bug_report', 'security', 'announcement')
  ),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  title_ka text not null,
  title_en text not null default '',
  title_ru text not null default '',
  message_ka text not null,
  message_en text not null default '',
  message_ru text not null default '',
  link_url text,
  target_type text not null default 'user' check (target_type in ('user', 'all', 'rank', 'role')),
  target_value text,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default 'System',
  scheduled_for timestamptz,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.notification_recipients (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_read boolean not null default false,
  read_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (notification_id, user_id)
);

create index if not exists notif_recipients_user_idx on public.notification_recipients (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;
alter table public.notification_recipients enable row level security;

drop policy if exists "notif_recipients_owner_read" on public.notification_recipients;
create policy "notif_recipients_owner_read" on public.notification_recipients
  for select using (auth.uid() = user_id or public.has_role_at_least('admin'));

drop policy if exists "notif_recipients_owner_update" on public.notification_recipients;
create policy "notif_recipients_owner_update" on public.notification_recipients
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notif_read_by_recipient" on public.notifications;
create policy "notif_read_by_recipient" on public.notifications
  for select using (
    exists (
      select 1 from public.notification_recipients nr
      where nr.notification_id = notifications.id and nr.user_id = auth.uid()
    ) or public.has_role_at_least('admin')
  );

drop policy if exists "notif_admin_manage" on public.notifications;
create policy "notif_admin_manage" on public.notifications
  for all using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- Enable Supabase Realtime for notification_recipients (safe idempotent check)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notification_recipients;
  end if;
exception when duplicate_object then
  null;
end $$;

-- 10. bug_reports & bug_report_messages
create table if not exists public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  username text not null,
  title text not null,
  category text not null check (
    category in ('website', 'launcher', 'minecraft_server', 'store_payments', 'authentication', 'skin_cape', 'gameplay', 'other')
  ),
  affected_server text,
  description text not null,
  steps_to_reproduce text,
  attachments jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (
    status in ('open', 'under_review', 'in_progress', 'resolved', 'rejected', 'closed')
  ),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  assigned_to uuid references public.profiles(id) on delete set null,
  assigned_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bug_report_messages (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.bug_reports(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  sender_role text not null default 'player',
  message text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists bug_reports_user_idx on public.bug_reports (user_id, created_at desc);
create index if not exists bug_reports_status_idx on public.bug_reports (status, priority);
create index if not exists bug_messages_report_idx on public.bug_report_messages (report_id, created_at asc);

alter table public.bug_reports enable row level security;
alter table public.bug_report_messages enable row level security;

drop policy if exists "bug_reports_owner_or_staff_read" on public.bug_reports;
create policy "bug_reports_owner_or_staff_read" on public.bug_reports
  for select using (auth.uid() = user_id or public.has_role_at_least('support'));

drop policy if exists "bug_reports_owner_insert" on public.bug_reports;
create policy "bug_reports_owner_insert" on public.bug_reports
  for insert with check (auth.uid() = user_id);

drop policy if exists "bug_reports_staff_update" on public.bug_reports;
create policy "bug_reports_staff_update" on public.bug_reports
  for update using (public.has_role_at_least('support'))
  with check (public.has_role_at_least('support'));

drop policy if exists "bug_messages_owner_or_staff_read" on public.bug_report_messages;
create policy "bug_messages_owner_or_staff_read" on public.bug_report_messages
  for select using (
    (not is_internal and exists (
      select 1 from public.bug_reports br where br.id = report_id and br.user_id = auth.uid()
    )) or public.has_role_at_least('support')
  );

drop policy if exists "bug_messages_insert" on public.bug_report_messages;
create policy "bug_messages_insert" on public.bug_report_messages
  for insert with check (
    (not is_internal and exists (
      select 1 from public.bug_reports br where br.id = report_id and br.user_id = auth.uid()
    )) or public.has_role_at_least('support')
  );

-- 11. Storage bucket for bug report screenshot attachments
insert into storage.buckets (id, name, public)
values ('bug-reports', 'bug-reports', true)
on conflict (id) do nothing;

drop policy if exists "bug_reports_storage_read" on storage.objects;
create policy "bug_reports_storage_read" on storage.objects
  for select using (bucket_id = 'bug-reports');

drop policy if exists "bug_reports_storage_upload" on storage.objects;
create policy "bug_reports_storage_upload" on storage.objects
  for insert with check (bucket_id = 'bug-reports' and auth.role() = 'authenticated');

-- 12. Seed Monthly & Lifetime variants for existing purchasable ranks (idempotent)
insert into public.product_variants (product_id, label_ka, label_en, label_ru, duration_type, duration_days, price_hc, price_gel, sort_order)
select
  p.id,
  'თვიური (30 დღე)', 'Monthly (30 days)', 'Месяц (30 дней)',
  'monthly', 30,
  greatest(100, round(p.price_hc * 0.35)::int),
  greatest(1, round((p.price_gel * 0.35)::numeric, 2)),
  1
from public.products p
where p.category = 'ranks'
on conflict (product_id, duration_type) do nothing;

insert into public.product_variants (product_id, label_ka, label_en, label_ru, duration_type, duration_days, price_hc, price_gel, sort_order)
select
  p.id,
  'სამუდამო', 'Lifetime', 'Навсегда',
  'lifetime', null,
  p.price_hc,
  p.price_gel,
  2
from public.products p
where p.category = 'ranks'
on conflict (product_id, duration_type) do nothing;
