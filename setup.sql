-- Change YOUR_EMAIL (all 3 places) to the admin's email, in lowercase.
create table public.items (
  id bigint generated always as identity primary key,
  section text not null check (section in ('collection','making')),
  name text not null,
  info text,
  path text not null,
  created_at timestamptz default now()
);
alter table public.items enable row level security;
grant select on public.items to anon, authenticated;
grant insert, delete on public.items to authenticated;

create policy "anyone can view" on public.items for select using (true);
create policy "admin manages" on public.items for all to authenticated
  using (auth.jwt()->>'email' = 'YOUR_EMAIL')
  with check (auth.jwt()->>'email' = 'YOUR_EMAIL');

insert into storage.buckets (id, name, public) values ('media','media',true);
create policy "admin media" on storage.objects for all to authenticated
  using (bucket_id = 'media' and auth.jwt()->>'email' = 'YOUR_EMAIL')
  with check (bucket_id = 'media' and auth.jwt()->>'email' = 'YOUR_EMAIL');
