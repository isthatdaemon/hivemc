-- Keep English and Georgian content only, and move saved Russian preferences to English.

alter table public.ranks
  drop column if exists description_ru;

alter table public.capes
  drop column if exists name_ru,
  drop column if exists description_ru;

alter table public.products
  drop column if exists name_ru,
  drop column if exists description_ru;

alter table public.product_variants
  drop column if exists label_ru;

alter table public.news_articles
  drop column if exists title_ru,
  drop column if exists excerpt_ru,
  drop column if exists content_ru;

alter table public.servers
  drop column if exists description_ru;

alter table public.notifications
  drop column if exists title_ru,
  drop column if exists message_ru;

drop table if exists public._legacy_ru_content_archive;

update public.player_settings
set preferred_locale = 'en'
where preferred_locale = 'ru';

alter table public.player_settings
  alter column preferred_locale set default 'en',
  drop constraint if exists player_settings_preferred_locale_check;

alter table public.player_settings
  add constraint player_settings_preferred_locale_check
  check (preferred_locale in ('en', 'ka'));

update auth.users
set raw_user_meta_data = jsonb_set(
  coalesce(raw_user_meta_data, '{}'::jsonb),
  '{locale}',
  '"en"'::jsonb,
  true
)
where raw_user_meta_data ->> 'locale' = 'ru';

do $$
declare
  locale_constraint record;
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'locale'
  ) then
    update public.profiles
    set locale = 'en'
    where locale = 'ru';

    for locale_constraint in
      select conname
      from pg_constraint
      where conrelid = 'public.profiles'::regclass
        and contype = 'c'
        and position('locale' in pg_get_constraintdef(oid)) > 0
    loop
      execute format('alter table public.profiles drop constraint %I', locale_constraint.conname);
    end loop;

    alter table public.profiles
      alter column locale set default 'en',
      add constraint profiles_locale_supported_check check (locale in ('en', 'ka'));
  end if;
end
$$;

create or replace function public.normalize_auth_user_locale()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'locale', '') not in ('en', 'ka') then
    new.raw_user_meta_data := jsonb_set(
      coalesce(new.raw_user_meta_data, '{}'::jsonb),
      '{locale}',
      '"en"'::jsonb,
      true
    );
  end if;

  return new;
end;
$$;

drop trigger if exists normalize_auth_user_locale on auth.users;
create trigger normalize_auth_user_locale
  before insert on auth.users
  for each row execute function public.normalize_auth_user_locale();
