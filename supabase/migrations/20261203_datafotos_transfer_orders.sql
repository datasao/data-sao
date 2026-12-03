create table public.datafotos_transfer_orders (
  id uuid primary key,
  photos jsonb not null check (
    jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) between 1 and 60
  ),
  total integer not null check (total > 0),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reported_at timestamptz,
  reviewed_at timestamptz
);

alter table public.datafotos_transfer_orders enable row level security;
revoke all on public.datafotos_transfer_orders from public, anon, authenticated;
grant select on public.datafotos_transfer_orders to anon, authenticated;
grant insert (id, photos, total) on public.datafotos_transfer_orders to anon;
grant update (status, reported_at) on public.datafotos_transfer_orders to anon;
grant update (status, reviewed_at) on public.datafotos_transfer_orders to authenticated;

create policy datafotos_transfer_backend_read on public.datafotos_transfer_orders
  for select to anon using ((select datafotos_private.delivery_access()));

create policy datafotos_transfer_backend_create on public.datafotos_transfer_orders
  for insert to anon with check ((select datafotos_private.delivery_access()));

create policy datafotos_transfer_backend_report on public.datafotos_transfer_orders
  for update to anon
  using (status = 'draft' and (select datafotos_private.delivery_access()))
  with check (status = 'pending' and reported_at is not null and (select datafotos_private.delivery_access()));

create policy datafotos_transfer_admin_read on public.datafotos_transfer_orders
  for select to authenticated using (
    status <> 'draft' and exists (select 1 from public.android_admins where user_id = (select auth.uid()))
  );

create policy datafotos_transfer_admin_review on public.datafotos_transfer_orders
  for update to authenticated using (
    status = 'pending' and exists (select 1 from public.android_admins where user_id = (select auth.uid()))
  ) with check (
    status in ('approved', 'rejected') and reviewed_at is not null
    and exists (select 1 from public.android_admins where user_id = (select auth.uid()))
  );
