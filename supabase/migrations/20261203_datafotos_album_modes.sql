create table public.datafotos_album_modes (
  album text primary key check (char_length(album) between 1 and 100),
  is_free boolean not null default false
);
alter table public.datafotos_album_modes enable row level security;
revoke all on public.datafotos_album_modes from public, anon, authenticated;
grant select on public.datafotos_album_modes to anon, authenticated;
grant insert, update on public.datafotos_album_modes to authenticated;

create policy datafotos_modes_public_read on public.datafotos_album_modes for select using (true);
create policy datafotos_modes_admin_insert on public.datafotos_album_modes for insert to authenticated
  with check (exists (select 1 from public.android_admins where user_id = (select auth.uid())));
create policy datafotos_modes_admin_update on public.datafotos_album_modes for update to authenticated
  using (exists (select 1 from public.android_admins where user_id = (select auth.uid())))
  with check (exists (select 1 from public.android_admins where user_id = (select auth.uid())));

create or replace view public.datafotos_albums with (security_invoker = true) as
select ranked.album, id as cover_id, created_at as updated_at, photo_count,
  coalesce(modes.is_free, false) as is_free
from (
  select album, id, created_at, count(*) over (partition by album) as photo_count,
    row_number() over (partition by album order by created_at desc, id desc) as cover_rank
  from public.datafotos_photos
) ranked
left join public.datafotos_album_modes modes on modes.album = ranked.album
where cover_rank = 1;
