create index datafotos_photos_album_order on public.datafotos_photos
  (album, created_at desc, id desc);

create view public.datafotos_albums with (security_invoker = true) as
select album, id as cover_id, created_at as updated_at, photo_count
from (
  select album, id, created_at, count(*) over (partition by album) as photo_count,
    row_number() over (partition by album order by created_at desc, id desc) as cover_rank
  from public.datafotos_photos
) ranked
where cover_rank = 1;

revoke all on public.datafotos_albums from public, anon, authenticated;
grant select on public.datafotos_albums to anon, authenticated;
