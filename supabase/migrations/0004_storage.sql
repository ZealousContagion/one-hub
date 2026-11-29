-- =============================================================================
-- 0004 · Storage buckets
--
-- Public read (project photos, posters and item photos are not sensitive),
-- authenticated write, owner-or-admin delete.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('showcase-media', 'showcase-media', true, 5242880, array['image/png','image/jpeg','image/webp','image/gif']),
  ('event-posters',  'event-posters',  true, 5242880, array['image/png','image/jpeg','image/webp']),
  ('asset-photos',   'asset-photos',   true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists onehub_public_read on storage.objects;
create policy onehub_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('showcase-media', 'event-posters', 'asset-photos'));

drop policy if exists onehub_member_upload on storage.objects;
create policy onehub_member_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('showcase-media', 'event-posters', 'asset-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists onehub_owner_update on storage.objects;
create policy onehub_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('showcase-media', 'event-posters', 'asset-photos')
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin())
  );

drop policy if exists onehub_owner_delete on storage.objects;
create policy onehub_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('showcase-media', 'event-posters', 'asset-photos')
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin())
  );
