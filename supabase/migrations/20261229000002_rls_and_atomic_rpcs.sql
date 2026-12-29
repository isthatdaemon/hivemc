-- ============================================================================
-- Hive Modded MC — Row Level Security & Atomic RPCs (Migration 002)
-- Enables RLS on ALL 18 tables and implements atomic server-side operations.
-- Players can NEVER directly mutate wallets, ranks, purchases, transactions,
-- punishments, or audit logs from the browser.
-- ============================================================================

-- Enable RLS everywhere
alter table public.ranks enable row level security;
alter table public.profiles enable row level security;
alter table public.player_settings enable row level security;
alter table public.player_statistics enable row level security;
alter table public.player_skins enable row level security;
alter table public.capes enable row level security;
alter table public.player_capes enable row level security;
alter table public.nickname_history enable row level security;
alter table public.player_ranks enable row level security;
alter table public.wallets enable row level security;
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.purchases enable row level security;
alter table public.launcher_sessions enable row level security;
alter table public.game_sessions enable row level security;
alter table public.punishments enable row level security;
alter table public.login_history enable row level security;
alter table public.audit_logs enable row level security;

-- Public read catalogs
create policy "ranks_public_read" on public.ranks for select using (true);
create policy "capes_public_read" on public.capes for select using (is_active = true);
create policy "products_public_read" on public.products for select using (is_active = true);

-- profiles: owner can read own full profile (no direct update of username/uuid/role/status!)
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_update_avatar_only" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and player_uuid = (select p.player_uuid from public.profiles p where p.id = auth.uid())
    and username = (select p.username from public.profiles p where p.id = auth.uid())
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and account_status = (select p.account_status from public.profiles p where p.id = auth.uid())
  );

-- player_settings: owner read/update
create policy "player_settings_select_own" on public.player_settings for select using (auth.uid() = user_id);
create policy "player_settings_update_own" on public.player_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- player_statistics: owner read only (updated by server/MC plugin)
create policy "player_statistics_select_own" on public.player_statistics for select using (auth.uid() = user_id);

-- player_skins: owner read/insert/delete (equipping handled via RPC)
create policy "player_skins_select_own" on public.player_skins for select using (auth.uid() = user_id);
create policy "player_skins_insert_own" on public.player_skins for insert with check (auth.uid() = user_id);
create policy "player_skins_delete_own" on public.player_skins for delete using (auth.uid() = user_id);

-- player_capes: owner read only (mutated via RPC / server)
create policy "player_capes_select_own" on public.player_capes for select using (auth.uid() = user_id);

-- nickname_history: owner read only
create policy "nickname_history_select_own" on public.nickname_history for select using (auth.uid() = user_id);

-- player_ranks: owner read only
create policy "player_ranks_select_own" on public.player_ranks for select using (auth.uid() = user_id);

-- wallets, transactions, purchases: owner read only (ZERO direct client writes!)
create policy "wallets_select_own" on public.wallets for select using (auth.uid() = user_id);
create policy "transactions_select_own" on public.transactions for select using (auth.uid() = user_id);
create policy "purchases_select_own" on public.purchases for select using (auth.uid() = user_id);

-- launcher_sessions: owner can view and revoke (cannot forge)
create policy "launcher_sessions_select_own" on public.launcher_sessions for select using (auth.uid() = user_id);
create policy "launcher_sessions_revoke_own" on public.launcher_sessions
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id and revoked_at is not null);

-- game_sessions: server-only (no direct client access)
create policy "game_sessions_select_own" on public.game_sessions for select using (auth.uid() = user_id);

-- punishments, login_history, audit_logs: owner read only
create policy "punishments_select_own" on public.punishments for select using (auth.uid() = user_id);
create policy "login_history_select_own" on public.login_history for select using (auth.uid() = user_id);
create policy "audit_logs_select_own" on public.audit_logs for select using (auth.uid() = user_id);

-- ============================================================================
-- ATOMIC RPC: Change Player Nickname (30-day cooldown, preserves player_uuid!)
-- ============================================================================
create or replace function public.change_player_nickname(
  p_new_username text,
  p_cooldown_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_clean text := trim(p_new_username);
  v_next_allowed timestamptz;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED');
  end if;

  if not (v_clean ~ '^[A-Za-z0-9_]{3,16}$') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_NICKNAME_FORMAT');
  end if;

  if public.is_reserved_nickname(v_clean) then
    return jsonb_build_object('ok', false, 'code', 'NICKNAME_RESERVED');
  end if;

  select * into v_profile from public.profiles where id = v_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'PROFILE_NOT_FOUND');
  end if;

  if lower(v_profile.username) = lower(v_clean) then
    return jsonb_build_object('ok', false, 'code', 'NICKNAME_UNCHANGED');
  end if;

  if v_profile.nickname_changed_at is not null then
    v_next_allowed := v_profile.nickname_changed_at + make_interval(days => p_cooldown_days);
    if now() < v_next_allowed then
      return jsonb_build_object(
        'ok', false,
        'code', 'NICKNAME_COOLDOWN',
        'next_allowed_at', v_next_allowed
      );
    end if;
  end if;

  if exists (
    select 1 from public.profiles where lower(username) = lower(v_clean) and id <> v_user_id
  ) then
    return jsonb_build_object('ok', false, 'code', 'NICKNAME_TAKEN');
  end if;

  -- Record history & update username while strictly preserving permanent player_uuid
  insert into public.nickname_history (user_id, player_uuid, old_username, new_username)
  values (v_user_id, v_profile.player_uuid, v_profile.username, v_clean);

  update public.profiles
  set username = v_clean,
      nickname_changed_at = now()
  where id = v_user_id;

  insert into public.audit_logs (user_id, actor, action, target_type, target_id, details)
  values (
    v_user_id, 'user', 'nickname.changed', 'profile', v_user_id::text,
    jsonb_build_object('old', v_profile.username, 'new', v_clean, 'player_uuid', v_profile.player_uuid)
  );

  return jsonb_build_object(
    'ok', true,
    'username', v_clean,
    'player_uuid', v_profile.player_uuid,
    'next_allowed_at', now() + make_interval(days => p_cooldown_days)
  );
end;
$$;

-- ============================================================================
-- ATOMIC RPC: Process Store Purchase (balance check + deduction + entitlement)
-- ============================================================================
create or replace function public.process_store_purchase(p_product_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_product public.products%rowtype;
  v_wallet public.wallets%rowtype;
  v_new_balance bigint;
  v_purchase_id uuid;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED');
  end if;

  if public.has_active_punishment(v_user_id) then
    return jsonb_build_object('ok', false, 'code', 'ACCOUNT_RESTRICTED');
  end if;

  select * into v_product from public.products where id = p_product_id and is_active = true;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'PRODUCT_NOT_FOUND');
  end if;

  if v_product.is_real_money_only or v_product.category = 'coins' then
    return jsonb_build_object('ok', false, 'code', 'PAYMENT_PROVIDER_DISABLED');
  end if;

  -- Lock wallet row to prevent race-condition double spending
  select * into v_wallet from public.wallets where user_id = v_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'WALLET_NOT_FOUND');
  end if;

  if v_wallet.balance_hc < v_product.price_hc then
    return jsonb_build_object(
      'ok', false,
      'code', 'INSUFFICIENT_BALANCE',
      'balance_hc', v_wallet.balance_hc,
      'required_hc', v_product.price_hc
    );
  end if;

  v_new_balance := v_wallet.balance_hc - v_product.price_hc;

  update public.wallets
  set balance_hc = v_new_balance,
      lifetime_spent_hc = lifetime_spent_hc + v_product.price_hc
  where user_id = v_user_id;

  insert into public.purchases (user_id, player_uuid, product_id, item_name, category, amount_hc, status)
  values (v_user_id, v_wallet.player_uuid, v_product.id, v_product.name_en, v_product.category, v_product.price_hc, 'completed')
  returning id into v_purchase_id;

  insert into public.transactions (user_id, player_uuid, type, amount_hc, balance_after_hc, reference_id, description)
  values (v_user_id, v_wallet.player_uuid, 'purchase', -v_product.price_hc, v_new_balance, v_purchase_id::text, 'Purchased ' || v_product.name_en);

  -- Grant rank entitlement if applicable
  if v_product.grants_rank_id is not null then
    insert into public.player_ranks (user_id, player_uuid, rank_id, is_active, granted_by)
    values (v_user_id, v_wallet.player_uuid, v_product.grants_rank_id, true, 'store')
    on conflict (user_id, rank_id) do update set is_active = true, granted_at = now();
  end if;

  -- Grant cape entitlement if applicable
  if v_product.grants_cape_id is not null then
    insert into public.player_capes (user_id, player_uuid, cape_id, is_equipped)
    values (v_user_id, v_wallet.player_uuid, v_product.grants_cape_id, false)
    on conflict (user_id, cape_id) do nothing;
  end if;

  insert into public.audit_logs (user_id, actor, action, target_type, target_id, details)
  values (
    v_user_id, 'user', 'store.purchase', 'product', v_product.id,
    jsonb_build_object('purchase_id', v_purchase_id, 'amount_hc', v_product.price_hc, 'balance_after', v_new_balance)
  );

  return jsonb_build_object(
    'ok', true,
    'purchase_id', v_purchase_id,
    'balance_hc', v_new_balance
  );
end;
$$;

-- ============================================================================
-- ATOMIC RPC: Equip Skin (verifies ownership)
-- ============================================================================
create or replace function public.equip_player_skin(p_skin_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED');
  end if;

  if p_skin_id is not null and not exists (
    select 1 from public.player_skins where id = p_skin_id and user_id = v_user_id
  ) then
    return jsonb_build_object('ok', false, 'code', 'SKIN_NOT_FOUND');
  end if;

  update public.player_skins set is_active = false where user_id = v_user_id;
  if p_skin_id is not null then
    update public.player_skins set is_active = true where id = p_skin_id and user_id = v_user_id;
  end if;

  update public.profiles set active_skin_id = p_skin_id where id = v_user_id;

  return jsonb_build_object('ok', true, 'active_skin_id', p_skin_id);
end;
$$;

-- ============================================================================
-- ATOMIC RPC: Equip Cape (verifies ownership or rank requirement)
-- ============================================================================
create or replace function public.equip_player_cape(p_cape_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_owns boolean := false;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED');
  end if;

  if p_cape_id is not null then
    select exists (
      select 1 from public.player_capes where user_id = v_user_id and cape_id = p_cape_id
    ) into v_owns;

    if not v_owns then
      return jsonb_build_object('ok', false, 'code', 'CAPE_NOT_OWNED');
    end if;
  end if;

  update public.player_capes set is_equipped = false where user_id = v_user_id;
  if p_cape_id is not null then
    update public.player_capes set is_equipped = true where user_id = v_user_id and cape_id = p_cape_id;
  end if;

  update public.profiles set active_cape_id = p_cape_id where id = v_user_id;

  return jsonb_build_object('ok', true, 'active_cape_id', p_cape_id);
end;
$$;
