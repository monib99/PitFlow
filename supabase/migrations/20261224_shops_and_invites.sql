-- PitFlow, 24 Dec 2026: an invitation decides which shop someone joins, and nothing else.
-- No invitation means no shop: they wait on a screen belonging to nobody.

create table if not exists public.invites (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  email       text not null,
  role        public.app_role not null default 'staff',
  invited_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  unique (shop_id, email)
);
create index if not exists invites_email_idx
  on public.invites (lower(email)) where accepted_at is null;

alter table public.invites enable row level security;

drop policy if exists "super admin reads invites"   on public.invites;
drop policy if exists "super admin sends invites"   on public.invites;
drop policy if exists "super admin cancels invites" on public.invites;

create policy "super admin reads invites" on public.invites for select
  using (shop_id = my_shop() and my_role() = 'superadmin');
create policy "super admin sends invites" on public.invites for insert
  with check (shop_id = my_shop() and my_role() = 'superadmin');
create policy "super admin cancels invites" on public.invites for delete
  using (shop_id = my_shop() and my_role() = 'superadmin');

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare inv public.invites%rowtype;
begin
  select * into inv
    from public.invites
   where lower(email) = lower(new.email)
     and accepted_at is null
   order by created_at
   limit 1;

  insert into public.profiles (id, shop_id, email, full_name, role)
  values (new.id,
          inv.shop_id,
          new.email,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          coalesce(inv.role, 'pending'::public.app_role));

  if inv.id is not null then
    update public.invites set accepted_at = now() where id = inv.id;
  end if;

  return new;
end $$;

-- Creating a shop is the platform operator's job, not any shop's staff.
-- Deliberately no RLS policy: only the service role reads this.
create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;

create or replace function public.is_platform_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = uid)
$$;
