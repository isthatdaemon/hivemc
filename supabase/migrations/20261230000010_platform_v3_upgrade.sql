-- ============================================================================
-- Hive Modded MC — Migration 010:
--   1. Discord Settings in site_settings
--   2. Public Registered Player Count RPC (privacy-safe)
--   3. Store Product Preview, Custom Icons, Badges & Display Priority
--   4. Supabase Storage Bucket: store-icons (PNG/WebP, max 2 MB)
--   5. Store Analytics Metadata on purchases
--   6. Safe Archive & Removal of Obsolete Russian (*_ru) Database Columns
-- ============================================================================

-- 1. Seed default Discord invite setting in site_settings
insert into public.site_settings (key, value)
values (
  'discord_invite',
  '{"url": "https://discord.gg/KJqF4MDw2", "guildId": null}'::jsonb
)
on conflict (key) do nothing;

-- 2. Privacy-safe RPC returning ONLY the integer count of registered players
create or replace function public.get_public_player_count()
returns bigint
language sql
security definer
set search_path = public
as $$
  select count(*)::bigint from public.profiles;
$$;

grant execute on function public.get_public_player_count() to anon, authenticated;

-- 3. Extend public.products with preview details, custom icons, badges & priority
alter table public.products
  add column if not exists custom_icon_url text,
  add column if not exists default_icon_key text,
  add column if not exists badges text[] not null default '{}',
  add column if not exists is_featured boolean not null default false,
  add column if not exists display_priority integer not null default 0,
  add column if not exists included_items jsonb not null default '[]'::jsonb,
  add column if not exists privileges jsonb not null default '[]'::jsonb,
  add column if not exists commands jsonb not null default '[]'::jsonb,
  add column if not exists restrictions_en text,
  add column if not exists restrictions_ka text;

create index if not exists idx_products_display_priority
  on public.products (is_featured desc, display_priority desc, price_hc asc);

-- 4. Store Analytics metadata on public.purchases
alter table public.purchases
  add column if not exists source text not null default 'store',
  add column if not exists amount_gel numeric(10, 2),
  add column if not exists duration_type text,
  add column if not exists target_server_id text,
  add column if not exists refunded_at timestamptz;

create index if not exists idx_purchases_analytics
  on public.purchases (status, source, created_at desc);

-- 5. Create public Supabase Storage bucket for custom store icons
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-icons',
  'store-icons',
  true,
  2097152,
  array['image/png', 'image/webp']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/webp'];

drop policy if exists "store_icons_public_read" on storage.objects;
create policy "store_icons_public_read" on storage.objects
  for select using (bucket_id = 'store-icons');

drop policy if exists "store_icons_admin_insert" on storage.objects;
create policy "store_icons_admin_insert" on storage.objects
  for insert with check (bucket_id = 'store-icons' and public.has_role_at_least('admin'));

drop policy if exists "store_icons_admin_update" on storage.objects;
create policy "store_icons_admin_update" on storage.objects
  for update using (bucket_id = 'store-icons' and public.has_role_at_least('admin'));

drop policy if exists "store_icons_admin_delete" on storage.objects;
create policy "store_icons_admin_delete" on storage.objects
  for delete using (bucket_id = 'store-icons' and public.has_role_at_least('admin'));

-- 6. Safely archive obsolete Russian (*_ru) content before dropping columns
--    Only Founders can read the archive table.
create table if not exists public._legacy_ru_content_archive (
  id uuid primary key default gen_random_uuid(),
  source_table text not null,
  record_id text not null,
  payload jsonb not null,
  archived_at timestamptz not null default now()
);

alter table public._legacy_ru_content_archive enable row level security;

drop policy if exists "legacy_ru_archive_founder_read" on public._legacy_ru_content_archive;
create policy "legacy_ru_archive_founder_read" on public._legacy_ru_content_archive
  for select using (public.has_role_at_least('founder'));

do $$
begin
  -- Archive & drop products.name_ru / description_ru
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='name_ru') then
    insert into public._legacy_ru_content_archive (source_table, record_id, payload)
    select 'products', id::text, jsonb_build_object('name_ru', name_ru, 'description_ru', description_ru)
    from public.products
    where coalesce(name_ru, '') <> '' or coalesce(description_ru, '') <> '';
    alter table public.products drop column if exists name_ru, drop column if exists description_ru;
  end if;

  -- Archive & drop product_variants.label_ru
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='product_variants' and column_name='label_ru') then
    insert into public._legacy_ru_content_archive (source_table, record_id, payload)
    select 'product_variants', id::text, jsonb_build_object('label_ru', label_ru)
    from public.product_variants
    where coalesce(label_ru, '') <> '';
    alter table public.product_variants drop column if exists label_ru;
  end if;

  -- Archive & drop news_articles.*_ru
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='news_articles' and column_name='title_ru') then
    insert into public._legacy_ru_content_archive (source_table, record_id, payload)
    select 'news_articles', id::text, jsonb_build_object('title_ru', title_ru, 'excerpt_ru', excerpt_ru, 'content_ru', content_ru)
    from public.news_articles
    where coalesce(title_ru, '') <> '' or coalesce(excerpt_ru, '') <> '' or coalesce(content_ru, '') <> '';
    alter table public.news_articles drop column if exists title_ru, drop column if exists excerpt_ru, drop column if exists content_ru;
  end if;

  -- Archive & drop servers.description_ru
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='servers' and column_name='description_ru') then
    insert into public._legacy_ru_content_archive (source_table, record_id, payload)
    select 'servers', id::text, jsonb_build_object('description_ru', description_ru)
    from public.servers
    where coalesce(description_ru, '') <> '';
    alter table public.servers drop column if exists description_ru;
  end if;
end
$$;

-- 7. Migrate any saved user locale 'ru' -> 'en' (only if column exists)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'locale'
  ) then
    update public.profiles set locale = 'en' where locale = 'ru';
    alter table public.profiles alter column locale set default 'en';
  end if;
end
$$;
