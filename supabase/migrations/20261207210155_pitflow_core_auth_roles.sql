-- PitFlow core: one shop, staff profiles with roles, and shop records.
-- Copied from the live project's migration history on 24 Dec 2026 (applied 7 Dec 2026).
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create type public.app_role as enum ('pending', 'staff', 'manager', 'superadmin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete set null,
  email text,
  full_name text,
  role public.app_role not null default 'pending',
  created_at timestamptz not null default now()
);

-- Starter storage for shop data: one row per record, typed by kind.
create table public.records (
  shop_id uuid not null references public.shops(id) on delete cascade,
  kind text not null check (kind in ('customers','vehicles','stock','quotes','bookings','tasks','sales','purchases','supplierPrices','activity')),
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (shop_id, kind, id)
);
create index records_shop_kind on public.records (shop_id, kind);

insert into public.shops (name) values ('Demo Tyres Ltd');

-- Helpers (security definer so policies don't recurse into profiles RLS)
create or replace function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.my_shop() returns uuid
language sql stable security definer set search_path = public as $$
  select shop_id from public.profiles where id = auth.uid()
$$;

-- New sign-ups join the shop as 'pending' (no data access) until a super admin approves them.
-- The very first person to sign up becomes the super admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, shop_id, email, full_name, role)
  values (new.id, (select id from public.shops order by created_at limit 1), new.email,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          case when first_user then 'superadmin'::public.app_role else 'pending'::public.app_role end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.shops enable row level security;
alter table public.profiles enable row level security;
alter table public.records enable row level security;

create policy "members read their shop" on public.shops for select to authenticated
using (id = public.my_shop());

create policy "read own profile or shop team" on public.profiles for select to authenticated
using (id = auth.uid() or (shop_id = public.my_shop() and public.my_role() in ('manager','superadmin')));

create policy "super admin manages team" on public.profiles for update to authenticated
using (shop_id = public.my_shop() and public.my_role() = 'superadmin')
with check (shop_id = public.my_shop());

-- Staff can work with everyday records; purchases and supplier prices are for managers and the super admin.
create policy "members read records" on public.records for select to authenticated
using (shop_id = public.my_shop() and (
  public.my_role() in ('manager','superadmin')
  or (public.my_role() = 'staff' and kind not in ('purchases','supplierPrices'))));

create policy "members add records" on public.records for insert to authenticated
with check (shop_id = public.my_shop() and (
  public.my_role() in ('manager','superadmin')
  or (public.my_role() = 'staff' and kind not in ('purchases','supplierPrices'))));

create policy "members change records" on public.records for update to authenticated
using (shop_id = public.my_shop() and (
  public.my_role() in ('manager','superadmin')
  or (public.my_role() = 'staff' and kind not in ('purchases','supplierPrices'))))
with check (shop_id = public.my_shop());

create policy "managers delete records" on public.records for delete to authenticated
using (shop_id = public.my_shop() and public.my_role() in ('manager','superadmin'));

revoke execute on function public.handle_new_user() from public, anon, authenticated;
