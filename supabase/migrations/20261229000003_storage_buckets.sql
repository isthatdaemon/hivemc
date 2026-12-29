-- ============================================================================
-- Hive Modded MC — Supabase Storage Buckets & Policies (Migration 003)
-- Folder layout:
--   skins/{player_uuid}/{skin_id}.png
--   capes/{cape_id}.png
--   custom-capes/{player_uuid}/{cape_id}.png
--   avatars/{player_uuid}/avatar.png
--   store-assets/ranks|cosmetics|products/...
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('skins', 'skins', true, 1048576, array['image/png']),
  ('capes', 'capes', true, 1048576, array['image/png']),
  ('custom-capes', 'custom-capes', true, 1048576, array['image/png']),
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/webp', 'image/jpeg']),
  ('store-assets', 'store-assets', true, 5242880, array['image/png', 'image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Public read for rendered textures & store assets
create policy "storage_public_read"
  on storage.objects for select
  using (bucket_id in ('skins', 'capes', 'custom-capes', 'avatars', 'store-assets'));

-- Authenticated users can upload/delete ONLY inside their own {player_uuid} folder
create policy "skins_owner_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'skins'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = (
      select player_uuid::text from public.profiles where id = auth.uid()
    )
  );

create policy "skins_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'skins'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = (
      select player_uuid::text from public.profiles where id = auth.uid()
    )
  );

create policy "avatars_owner_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = (
      select player_uuid::text from public.profiles where id = auth.uid()
    )
  );

-- Custom capes require a rank with can_upload_custom_cape = true
create policy "custom_capes_rank_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'custom-capes'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = (
      select player_uuid::text from public.profiles where id = auth.uid()
    )
    and exists (
      select 1
      from public.player_ranks pr
      join public.ranks r on r.id = pr.rank_id
      where pr.user_id = auth.uid()
        and pr.is_active = true
        and r.can_upload_custom_cape = true
        and (pr.expires_at is null or pr.expires_at > now())
    )
  );
