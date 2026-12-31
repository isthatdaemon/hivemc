-- ============================================================================
-- Hive Modded MC — Migration 014: Ensure modpack-files Storage Bucket Config
-- Ensures public read, no restrictive MIME type allowlist (accepts .jar, .toml,
-- .json, .cfg, .zip, .ogg, .png, etc.), and explicit admin+ INSERT/UPDATE/DELETE
-- policies required by Supabase Storage upsert uploads.
-- ============================================================================

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('modpack-files', 'modpack-files', true, null, null)
on conflict (id) do update
set
  public = true,
  allowed_mime_types = null,
  file_size_limit = null;

drop policy if exists "modpack_files_storage_public_read" on storage.objects;
create policy "modpack_files_storage_public_read" on storage.objects
  for select using (bucket_id = 'modpack-files');

drop policy if exists "modpack_files_storage_admin_insert" on storage.objects;
create policy "modpack_files_storage_admin_insert" on storage.objects
  for insert with check (bucket_id = 'modpack-files' and public.has_role_at_least('admin'));

drop policy if exists "modpack_files_storage_admin_update" on storage.objects;
create policy "modpack_files_storage_admin_update" on storage.objects
  for update
  using (bucket_id = 'modpack-files' and public.has_role_at_least('admin'))
  with check (bucket_id = 'modpack-files' and public.has_role_at_least('admin'));

drop policy if exists "modpack_files_storage_admin_delete" on storage.objects;
create policy "modpack_files_storage_admin_delete" on storage.objects
  for delete using (bucket_id = 'modpack-files' and public.has_role_at_least('admin'));
