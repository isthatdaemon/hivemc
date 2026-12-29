-- ============================================================================
-- Hive Modded MC — Initial Database Schema (Migration 001)
-- Creates all 18 core tables, foreign keys, unique constraints, indexes,
-- and auto-provisioning triggers tied to Supabase Auth (auth.users).
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper: updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Helper: Minecraft-compatible deterministic UUID v3 (offline-style namespace)
create or replace function public.generate_player_uuid(p_seed text)
returns uuid
language sql
immutable
as $$
  select (
    substr(md5('HiveModdedMC:' || lower(p_seed)), 1, 8) || '-' ||
    substr(md5('HiveModdedMC:' || lower(p_seed)), 9, 4) || '-3' ||
    substr(md5('HiveModdedMC:' || lower(p_seed)), 14, 3) || '-' ||
    'a' || substr(md5('HiveModdedMC:' || lower(p_seed)), 18, 3) || '-' ||
    substr(md5('HiveModdedMC:' || lower(p_seed)), 21, 12)
  )::uuid;
$$;

-- 1. ranks
create table if not exists public.ranks (
  id text primary key,
  name text not null,
  color text not null default '#A1A1AA',
  badge_bg text not null default 'rgba(161,161,170,0.15)',
  priority integer not null default 0,
  can_upload_custom_cape boolean not null default false,
  description_ka text not null default '',
  description_en text not null default '',
  description_ru text not null default '',
  perks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. profiles (one-to-one with auth.users, permanent player_uuid)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  player_uuid uuid not null unique,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  email text not null,
  avatar_url text,
  active_skin_id uuid,
  active_cape_id text,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'banned')),
  role text not null default 'player' check (role in ('player', 'moderator', 'admin', 'owner')),
  nickname_changed_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_uidx on public.profiles (lower(username));
create unique index if not exists profiles_email_lower_uidx on public.profiles (lower(email));
create index if not exists profiles_player_uuid_idx on public.profiles (player_uuid);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3. player_settings
create table if not exists public.player_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_locale text not null default 'ka' check (preferred_locale in ('ka', 'en', 'ru')),
  email_notifications boolean not null default true,
  security_alerts boolean not null default true,
  marketing_emails boolean not null default false,
  profile_visibility text not null default 'public' check (profile_visibility in ('public', 'friends', 'private')),
  show_playtime boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger player_settings_set_updated_at
  before update on public.player_settings
  for each row execute function public.set_updated_at();

-- 4. player_statistics
create table if not exists public.player_statistics (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  player_uuid uuid not null unique references public.profiles(player_uuid) on delete cascade,
  total_playtime_seconds bigint not null default 0,
  blocks_broken bigint not null default 0,
  blocks_placed bigint not null default 0,
  mobs_killed bigint not null default 0,
  deaths integer not null default 0,
  advancements_completed integer not null default 0,
  last_server_id text,
  last_seen_ingame_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 5. player_skins
create table if not exists public.player_skins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  name text not null default 'Custom Skin',
  storage_path text not null,
  model text not null default 'classic' check (model in ('classic', 'slim')),
  width integer not null check (width = 64),
  height integer not null check (height in (32, 64)),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 1048576),
  sha256_hash text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists player_skins_user_idx on public.player_skins (user_id, created_at desc);

-- 6. capes (catalog)
create table if not exists public.capes (
  id text primary key,
  name_ka text not null,
  name_en text not null,
  name_ru text not null,
  description_ka text not null default '',
  description_en text not null default '',
  description_ru text not null default '',
  category text not null check (category in ('default', 'rank', 'premium', 'seasonal', 'event', 'limited', 'admin')),
  storage_path text not null,
  required_rank_id text references public.ranks(id) on delete set null,
  price_hc integer,
  is_purchasable boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. player_capes (owned & custom capes)
create table if not exists public.player_capes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  cape_id text references public.capes(id) on delete cascade,
  is_custom boolean not null default false,
  custom_storage_path text,
  custom_name text,
  is_equipped boolean not null default false,
  acquired_at timestamptz not null default now(),
  unique (user_id, cape_id)
);

create index if not exists player_capes_user_idx on public.player_capes (user_id);

-- Add delayed FKs on profiles for active_skin_id and active_cape_id
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_active_skin_fk'
  ) then
    alter table public.profiles
      add constraint profiles_active_skin_fk
      foreign key (active_skin_id) references public.player_skins(id) on delete set null;
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_active_cape_fk'
  ) then
    alter table public.profiles
      add constraint profiles_active_cape_fk
      foreign key (active_cape_id) references public.capes(id) on delete set null;
  end if;
end $$;

-- 8. nickname_history
create table if not exists public.nickname_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  old_username text not null,
  new_username text not null,
  changed_at timestamptz not null default now()
);

create index if not exists nickname_history_user_idx on public.nickname_history (user_id, changed_at desc);

-- 9. player_ranks
create table if not exists public.player_ranks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  rank_id text not null references public.ranks(id) on delete restrict,
  is_active boolean not null default true,
  granted_by text not null default 'system',
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  unique (user_id, rank_id)
);

create index if not exists player_ranks_user_idx on public.player_ranks (user_id, is_active);

-- 10. wallets (1 GEL = 100 HC; mutated ONLY via atomic server RPCs)
create table if not exists public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  player_uuid uuid not null unique references public.profiles(player_uuid) on delete cascade,
  balance_hc bigint not null default 0 check (balance_hc >= 0),
  lifetime_earned_hc bigint not null default 0,
  lifetime_spent_hc bigint not null default 0,
  updated_at timestamptz not null default now()
);

create trigger wallets_set_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

-- 11. products (store catalog)
create table if not exists public.products (
  id text primary key,
  category text not null check (category in ('ranks', 'coins', 'keys', 'cosmetics', 'services')),
  name_ka text not null,
  name_en text not null,
  name_ru text not null,
  description_ka text not null default '',
  description_en text not null default '',
  description_ru text not null default '',
  price_hc integer not null check (price_hc >= 0),
  price_gel numeric(10,2) not null default 0,
  bonus_hc integer not null default 0,
  grants_rank_id text references public.ranks(id) on delete set null,
  grants_cape_id text references public.capes(id) on delete set null,
  color text not null default '#FFB800',
  badge text,
  image_url text,
  is_real_money_only boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 12. transactions (immutable ledger)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  type text not null check (type in ('purchase', 'topup', 'reward', 'refund', 'admin_adjust')),
  amount_hc bigint not null,
  balance_after_hc bigint not null,
  reference_id text,
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_idx on public.transactions (user_id, created_at desc);

-- 13. purchases
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  item_name text not null,
  category text not null,
  amount_hc integer not null,
  status text not null default 'completed' check (status in ('completed', 'pending', 'refunded')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists purchases_user_idx on public.purchases (user_id, created_at desc);

-- 14. launcher_sessions
create table if not exists public.launcher_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  refresh_token_hash text not null unique,
  device_name text not null default 'Hive Launcher',
  ip_address text,
  user_agent text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists launcher_sessions_user_idx on public.launcher_sessions (user_id, revoked_at);

-- 15. game_sessions (short-lived join tokens verified by Minecraft server)
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  launcher_session_id uuid references public.launcher_sessions(id) on delete cascade,
  session_token_hash text not null unique,
  server_id text not null,
  ip_address text,
  expires_at timestamptz not null,
  verified_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists game_sessions_token_idx on public.game_sessions (session_token_hash);

-- 16. punishments (bans, suspensions, mutes)
create table if not exists public.punishments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_uuid uuid not null references public.profiles(player_uuid) on delete cascade,
  type text not null check (type in ('ban', 'temp_ban', 'suspension', 'mute', 'warn')),
  reason text not null,
  issued_by text not null default 'system',
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists punishments_user_active_idx on public.punishments (user_id, is_active);

-- 17. login_history
create table if not exists public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('website', 'launcher')),
  ip_address text,
  user_agent text,
  success boolean not null default true,
  failure_reason text,
  created_at timestamptz not null default now()
);

create index if not exists login_history_user_idx on public.login_history (user_id, created_at desc);

-- 18. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  actor text not null default 'user',
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_user_idx on public.audit_logs (user_id, created_at desc);

-- Helper: Check if a player has an active ban/suspension
create or replace function public.has_active_punishment(p_user_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.punishments
    where user_id = p_user_id
      and is_active = true
      and type in ('ban', 'temp_ban', 'suspension')
      and (expires_at is null or expires_at > now())
  );
$$;

-- Helper: Reserved nickname check
create or replace function public.is_reserved_nickname(p_username text)
returns boolean
language sql
immutable
as $$
  select lower(p_username) = any (array[
    'admin', 'administrator', 'owner', 'staff', 'moderator', 'mod', 'helper',
    'support', 'system', 'server', 'console', 'hive', 'hivemodded', 'hivemc',
    'mojang', 'minecraft', 'notch', 'jeb', 'root', 'null', 'undefined'
  ]);
$$;

-- Trigger: Auto-provision player profile, permanent UUID, settings, stats, wallet, and default rank
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_player_uuid uuid;
  v_locale text;
begin
  v_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    'Player_' || substr(replace(new.id::text, '-', ''), 1, 6)
  );
  v_locale := coalesce(nullif(new.raw_user_meta_data ->> 'locale', ''), 'ka');
  if v_locale not in ('ka', 'en', 'ru') then
    v_locale := 'ka';
  end if;

  -- Permanent Minecraft-compatible UUID derived from Supabase auth.user.id (never changes on nickname change)
  v_player_uuid := public.generate_player_uuid(new.id::text);

  insert into public.profiles (id, player_uuid, username, email, last_login_at)
  values (new.id, v_player_uuid, v_username, new.email, now());

  insert into public.player_settings (user_id, preferred_locale)
  values (new.id, v_locale);

  insert into public.player_statistics (user_id, player_uuid)
  values (new.id, v_player_uuid);

  insert into public.wallets (user_id, player_uuid, balance_hc)
  values (new.id, v_player_uuid, 0);

  -- Assign default rank if seeded
  if exists (select 1 from public.ranks where id = 'default') then
    insert into public.player_ranks (user_id, player_uuid, rank_id, granted_by)
    values (new.id, v_player_uuid, 'default', 'system')
    on conflict do nothing;
  end if;

  -- Assign default cape if seeded
  if exists (select 1 from public.capes where id = 'default-honey') then
    insert into public.player_capes (user_id, player_uuid, cape_id, is_equipped)
    values (new.id, v_player_uuid, 'default-honey', false)
    on conflict do nothing;
  end if;

  insert into public.audit_logs (user_id, actor, action, target_type, target_id, details)
  values (new.id, 'system', 'account.created', 'profile', new.id::text, jsonb_build_object('username', v_username, 'player_uuid', v_player_uuid));

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
