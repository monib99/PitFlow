-- PitFlow, 24 Dec 2026: the Management page, for the people who run PitFlow together.
-- Platform admins (table platform_admins) create shops and choose partners.
-- Partners see the list of shops and share tasks. Neither can open a shop's records from here.

create table if not exists public.platform_partners (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now()
);
alter table public.platform_partners enable row level security;

-- 'admin', 'partner' or null, for the person signed in
create or replace function public.my_platform_role()
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from platform_admins where user_id = auth.uid()) then 'admin'
    when exists (select 1 from platform_partners where user_id = auth.uid()) then 'partner'
  end
$$;

drop policy if exists "admins read partners"   on public.platform_partners;
drop policy if exists "admins remove partners" on public.platform_partners;
create policy "admins read partners" on public.platform_partners for select to authenticated
  using (my_platform_role() = 'admin');
create policy "admins remove partners" on public.platform_partners for delete to authenticated
  using (my_platform_role() = 'admin');

-- Partners are added by email, but tied to the account, so the account must exist already.
create or replace function public.add_platform_partner(partner_email text)
returns void language plpgsql security definer set search_path = public as $$
declare who auth.users%rowtype;
begin
  if my_platform_role() is distinct from 'admin' then raise exception 'not_platform_admin'; end if;
  select * into who from auth.users
   where lower(email) = lower(trim(partner_email)) and email_confirmed_at is not null;
  if who.id is null then raise exception 'no_account'; end if;
  if exists (select 1 from platform_admins where user_id = who.id) then raise exception 'already_admin'; end if;
  insert into platform_partners (user_id, email) values (who.id, who.email) on conflict (user_id) do nothing;
end $$;

-- Who a task can be given to
create or replace function public.platform_people()
returns table (user_id uuid, name text) language sql stable security definer set search_path = public as $$
  select t.user_id, coalesce(nullif(p.full_name, ''), t.email)
    from (select a.user_id, a.email from platform_admins a union select b.user_id, b.email from platform_partners b) t
    left join profiles p on p.id = t.user_id
   where my_platform_role() is not null
   order by 2
$$;

-- The clients list: names and whether the owner has joined, never a shop's records
create or replace function public.platform_shops()
returns table (id uuid, name text, created_at timestamptz, people bigint, owner_joined boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.created_at,
         (select count(*) from profiles p where p.shop_id = s.id and p.role <> 'pending'),
         exists (select 1 from profiles p where p.shop_id = s.id and p.role = 'superadmin')
    from shops s
   where my_platform_role() is not null
   order by s.created_at desc
$$;

create table if not exists public.platform_tasks (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(trim(title)) between 1 and 200),
  notes      text not null default '' check (length(notes) <= 4000),
  area       text not null default 'Marketing' check (area in ('Marketing', 'Strategy', 'Sales', 'Product', 'Other')),
  status     text not null default 'To do' check (status in ('To do', 'Doing', 'Done')),
  assignee   uuid references auth.users(id) on delete set null,
  due        date,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.platform_tasks enable row level security;
drop policy if exists "platform team shares tasks" on public.platform_tasks;
create policy "platform team shares tasks" on public.platform_tasks for all to authenticated
  using (my_platform_role() is not null) with check (my_platform_role() is not null);

revoke execute on function public.my_platform_role() from public, anon;
revoke execute on function public.add_platform_partner(text) from public, anon;
revoke execute on function public.platform_people() from public, anon;
revoke execute on function public.platform_shops() from public, anon;
grant execute on function public.my_platform_role() to authenticated;
grant execute on function public.add_platform_partner(text) to authenticated;
grant execute on function public.platform_people() to authenticated;
grant execute on function public.platform_shops() to authenticated;
