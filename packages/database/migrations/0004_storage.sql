-- =====================================================
-- ShelfShare — Storage buckets and policies
-- Migration: 0004_storage.sql
-- =====================================================

-- Public bucket for book cover photos (so listings load fast on the map)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'book-covers',
  'book-covers',
  true,
  5 * 1024 * 1024, -- 5 MB
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

-- Private bucket for user avatars (still public-read but controlled writes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2 * 1024 * 1024, -- 2 MB
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

-- Storage policies: each user can only write into a folder named with their UUID
create policy "users upload to own book-cover folder"
  on storage.objects for insert
  with check (
    bucket_id = 'book-covers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users update own book covers"
  on storage.objects for update
  using (
    bucket_id = 'book-covers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users delete own book covers"
  on storage.objects for delete
  using (
    bucket_id = 'book-covers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "anyone reads book covers"
  on storage.objects for select
  using (bucket_id = 'book-covers');

create policy "users upload own avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users update own avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "anyone reads avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');
