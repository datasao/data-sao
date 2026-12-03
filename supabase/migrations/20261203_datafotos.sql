create table public.datafotos_photos (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 160),
  album text not null check (char_length(album) between 1 and 100),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  created_at timestamptz not null default now()
);
alter table public.datafotos_photos enable row level security;
revoke all on public.datafotos_photos from anon, authenticated;
grant select on public.datafotos_photos to anon, authenticated;
grant insert on public.datafotos_photos to authenticated;
create policy datafotos_public_catalog on public.datafotos_photos for select using (true);
create policy datafotos_publish on public.datafotos_photos for insert to authenticated
  with check (
    exists (select 1 from public.android_admins where user_id = (select auth.uid()))
    and exists (select 1 from storage.objects where bucket_id = 'datafotos-originals' and name = datafotos_photos.id::text)
    and exists (select 1 from storage.objects where bucket_id = 'datafotos-previews' and name = datafotos_photos.id::text || '.webp')
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('datafotos-originals', 'datafotos-originals', false, 26214400, array['image/jpeg','image/png','image/webp']),
  ('datafotos-previews', 'datafotos-previews', true, 4194304, array['image/webp']);

create policy datafotos_upload on storage.objects for insert to authenticated with check (
  bucket_id in ('datafotos-originals','datafotos-previews')
  and exists (select 1 from public.android_admins where user_id = (select auth.uid()))
);
create policy datafotos_admin_read on storage.objects for select to authenticated using (
  bucket_id in ('datafotos-originals','datafotos-previews')
  and exists (select 1 from public.android_admins where user_id = (select auth.uid()))
);
create policy datafotos_discard_unpublished on storage.objects for delete to authenticated using (
  bucket_id in ('datafotos-originals','datafotos-previews')
  and exists (select 1 from public.android_admins where user_id = (select auth.uid()))
  and not exists (
    select 1 from public.datafotos_photos where id::text = split_part(storage.objects.name, '.', 1)
  )
);

create schema if not exists datafotos_private;
revoke all on schema datafotos_private from public, anon, authenticated;
create table datafotos_private.delivery_key (hash bytea primary key);
alter table datafotos_private.delivery_key enable row level security;
grant usage on schema datafotos_private to anon, authenticated;

create function datafotos_private.delivery_access() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from datafotos_private.delivery_key
    where hash = sha256(convert_to(
      (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-datafotos-key'), 'UTF8'
    ))
  );
$$;
revoke all on function datafotos_private.delivery_access() from public;
grant execute on function datafotos_private.delivery_access() to anon, authenticated;
create policy datafotos_verified_delivery on storage.objects for select to anon, authenticated
  using (bucket_id = 'datafotos-originals' and (select datafotos_private.delivery_access()));
