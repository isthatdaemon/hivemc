-- ============================================================================
-- Hive Modded MC — Migration 005: Admin RBAC Hierarchy, CMS & Support Tables
-- Separates administrative roles (player, support, moderator, admin, founder)
-- completely from purchasable player ranks.
-- ============================================================================

-- 1. Upgrade profiles.role constraint to the 5-tier RBAC hierarchy
alter table public.profiles
  drop constraint if exists profiles_role_check;

update public.profiles
set role = 'founder'
where role = 'owner';

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('player', 'support', 'moderator', 'admin', 'founder'));

-- 2. RBAC helper functions (SECURITY DEFINER for safe RLS evaluation)
create or replace function public.role_level(p_role text)
returns integer
language sql
immutable
as $$
  select case lower(coalesce(p_role, 'player'))
    when 'founder' then 4
    when 'admin' then 3
    when 'moderator' then 2
    when 'support' then 1
    else 0
  end;
$$;

create or replace function public.get_current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid()),
    'player'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.role_level(public.get_current_user_role()) >= 1;
$$;

create or replace function public.has_role_at_least(p_min_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.role_level(public.get_current_user_role()) >= public.role_level(p_min_role);
$$;

-- 3. Prevent self-escalation of profiles.role from non-service / non-founder contexts
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    -- Allow service_role (server actions enforcing RBAC) or postgres superuser
    if current_setting('role', true) not in ('service_role', 'postgres') then
      if public.role_level(public.get_current_user_role()) < 4 then
        raise exception 'Forbidden: only Founder may change administrative roles.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();

-- 4. Allow 'kick' in punishments.type
alter table public.punishments
  drop constraint if exists punishments_type_check;

alter table public.punishments
  add constraint punishments_type_check
  check (type in ('ban', 'temp_ban', 'suspension', 'mute', 'warn', 'kick'));

-- 5. Servers table (real DB-backed server registry & monitoring)
create table if not exists public.servers (
  id text primary key,
  name text not null,
  modpack text not null,
  version text not null,
  status text not null default 'online' check (status in ('online', 'offline', 'maintenance')),
  players_online integer not null default 0,
  players_max integer not null default 150,
  tps numeric(4,2) not null default 20.0,
  server_host text,
  manifest_url text,
  updated_at timestamptz not null default now()
);

alter table public.servers enable row level security;

create policy "servers_public_read" on public.servers
  for select using (true);

create policy "servers_admin_manage" on public.servers
  for all using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- Seed the 3 official servers if table is empty
insert into public.servers (id, name, modpack, version, status, players_online, players_max, tps)
values
  ('hive-tech', 'Hive Tech & Create', 'Hive Industrial 1.21', '1.21.1 NeoForge', 'online', 0, 150, 20.0),
  ('amber-realms', 'Amber Realms RPG', 'Hive Arcane Fantasy', '1.21.1 NeoForge', 'online', 0, 120, 20.0),
  ('royal-skyhive', 'Royal SkyHive', 'Hive Skyblock Colony', '1.20.4 Fabric', 'online', 0, 100, 20.0)
on conflict (id) do nothing;

-- 6. News & Announcements CMS table
create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null default 'announcements' check (category in ('updates', 'announcements', 'events', 'maintenance')),
  title_ka text not null,
  title_en text not null default '',
  title_ru text not null default '',
  excerpt_ka text not null default '',
  excerpt_en text not null default '',
  excerpt_ru text not null default '',
  content_ka text not null default '',
  content_en text not null default '',
  content_ru text not null default '',
  image_url text,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Hive Team',
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.news_articles enable row level security;

create policy "news_public_read" on public.news_articles
  for select using (is_published = true or public.has_role_at_least('admin'));

create policy "news_admin_manage" on public.news_articles
  for all using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));

-- 7. Support Tickets table (managed by Support+ roles)
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  username text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  staff_response text,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.support_tickets enable row level security;

create policy "tickets_owner_or_staff_read" on public.support_tickets
  for select using (auth.uid() = user_id or public.has_role_at_least('support'));

create policy "tickets_owner_create" on public.support_tickets
  for insert with check (auth.uid() = user_id);

create policy "tickets_support_manage" on public.support_tickets
  for update using (public.has_role_at_least('support'))
  with check (public.has_role_at_least('support'));

-- 8. Staff read policies for audit_logs & punishments
create policy "audit_logs_admin_read" on public.audit_logs
  for select using (public.has_role_at_least('admin'));

create policy "punishments_mod_manage" on public.punishments
  for all using (public.has_role_at_least('moderator'))
  with check (public.has_role_at_least('moderator'));

create policy "products_admin_manage" on public.products
  for all using (public.has_role_at_least('admin'))
  with check (public.has_role_at_least('admin'));
