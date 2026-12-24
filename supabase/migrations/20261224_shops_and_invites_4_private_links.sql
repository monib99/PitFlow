-- PitFlow, 24 Dec 2026: joining a shop takes the invitation's private link.
-- Before this, whoever first registered an invited email address was put in the shop.
-- The link is passed on by whoever invited them, so joining doesn't depend on email arriving.

alter table public.invites add column if not exists token uuid not null default gen_random_uuid();
create unique index if not exists invites_token_idx on public.invites (token);

-- A new account belongs to no shop until it uses an invitation's link.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, shop_id, email, full_name, role)
  values (new.id, null, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), 'pending');
  return new;
end $$;

-- Accounts that already exist use the link too, instead of being linked by email address.
drop trigger if exists on_invite_created on public.invites;
drop function if exists public.apply_invite_to_existing_account();

-- What the join page shows to someone holding the link
create or replace function public.invite_details(invite_token uuid)
returns table (shop text, email text, has_account boolean)
language sql stable security definer set search_path = public as $$
  select s.name, i.email,
         exists (select 1 from auth.users u where lower(u.email) = lower(i.email) and u.email_confirmed_at is not null)
    from invites i join shops s on s.id = i.shop_id
   where i.token = invite_token and i.accepted_at is null
$$;
revoke execute on function public.invite_details(uuid) from public;
grant execute on function public.invite_details(uuid) to anon, authenticated;

-- For the join Edge Function: the account, if any, that already uses the invited address
create or replace function public.invite_account(invite_token uuid)
returns table (email text, user_id uuid, confirmed boolean, in_a_shop boolean)
language sql stable security definer set search_path = public as $$
  select lower(i.email), u.id, u.email_confirmed_at is not null, p.shop_id is not null
    from invites i
    left join auth.users u on lower(u.email) = lower(i.email)
    left join profiles p on p.id = u.id
   where i.token = invite_token and i.accepted_at is null
$$;
revoke execute on function public.invite_account(uuid) from public, anon, authenticated;
grant execute on function public.invite_account(uuid) to service_role;

-- Puts an account in the shop. The link and the invited address must both match,
-- and nobody is ever moved out of a shop they already belong to.
create or replace function public.claim_invite(invite_token uuid, claimer uuid, claimer_name text default null)
returns void language plpgsql security definer set search_path = public as $$
declare inv public.invites%rowtype;
begin
  select * into inv from invites where token = invite_token and accepted_at is null for update;
  if inv.id is null then raise exception 'invite_not_found'; end if;
  if not exists (select 1 from auth.users u where u.id = claimer and lower(u.email) = lower(inv.email)
                    and u.email_confirmed_at is not null) then
    raise exception 'different_email';
  end if;
  update profiles
     set shop_id = inv.shop_id, role = inv.role, full_name = coalesce(nullif(trim(claimer_name), ''), full_name)
   where id = claimer and shop_id is null;
  if not found then raise exception 'already_in_a_shop'; end if;
  update invites set accepted_at = now() where id = inv.id;
end $$;
revoke execute on function public.claim_invite(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_invite(uuid, uuid, text) to service_role;

-- The same, for someone already signed in
create or replace function public.accept_invite(invite_token uuid)
returns void language sql security definer set search_path = public as $$
  select claim_invite(invite_token, auth.uid())
$$;
revoke execute on function public.accept_invite(uuid) from public, anon;
grant execute on function public.accept_invite(uuid) to authenticated;

-- As before, but the answer includes the owner's link
create or replace function public.create_shop_with_owner(shop_name text, owner_email text, created_by uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s public.shops%rowtype;
  inv public.invites%rowtype;
  mail text := lower(trim(owner_email));
begin
  if created_by is null or not is_platform_admin(created_by) then
    raise exception 'not_platform_admin';
  end if;
  if exists (select 1 from auth.users u join public.profiles p on p.id = u.id
              where lower(u.email) = mail and p.shop_id is not null) then
    raise exception 'owner_already_in_a_shop';
  end if;
  if exists (select 1 from public.invites where lower(email) = mail and accepted_at is null) then
    raise exception 'owner_already_invited';
  end if;

  insert into public.shops (name) values (trim(shop_name)) returning * into s;
  insert into public.invites (shop_id, email, role, invited_by)
  values (s.id, mail, 'superadmin', created_by) returning * into inv;

  return jsonb_build_object(
    'shop', jsonb_build_object('id', s.id, 'name', s.name, 'created_at', s.created_at),
    'invite', jsonb_build_object('id', inv.id, 'email', inv.email, 'role', inv.role, 'accepted_at', inv.accepted_at, 'token', inv.token)
  );
end $$;
revoke execute on function public.create_shop_with_owner(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_shop_with_owner(text, text, uuid) to service_role;
