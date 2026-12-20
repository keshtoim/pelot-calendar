begin;
create table if not exists public.pelot_books (
 owner uuid primary key references auth.users(id) on delete cascade,
 revision uuid not null,
 book jsonb not null check(jsonb_typeof(book)='object')
);
alter table public.pelot_books enable row level security;
revoke all on public.pelot_books from public, anon, authenticated;
grant select,insert,update on public.pelot_books to authenticated;
drop policy if exists personal on public.pelot_books;
create policy personal on public.pelot_books for all to authenticated
 using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
commit;
