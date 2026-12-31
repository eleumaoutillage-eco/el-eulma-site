-- ============================================================================
--  19 BRICO — المشروع الثاني: قاعدة بيانات الصور والملفات المضغوطة فقط
--  Dedicated Media Storage Setup SQL (Run in Supabase Project #2 -> SQL Editor)
-- ============================================================================
--  * لا يحتوي هذا الملف على أي جداول للمتجر — مخصص للصور المضغوطة (WebP) فقط.
--  * هذا الملف آمن لإعادة التشغيل (Idempotent).
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,
  array[
    'image/webp',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/svg+xml',
    'video/mp4',
    'video/webm'
  ]
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880;

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read"
  on storage.objects for select
  using (bucket_id = 'media');

drop policy if exists "media_public_upload" on storage.objects;
create policy "media_public_upload"
  on storage.objects for insert
  with check (bucket_id = 'media');

drop policy if exists "media_public_update" on storage.objects;
create policy "media_public_update"
  on storage.objects for update
  using (bucket_id = 'media')
  with check (bucket_id = 'media');

drop policy if exists "media_public_delete" on storage.objects;
create policy "media_public_delete"
  on storage.objects for delete
  using (bucket_id = 'media');
