-- PitFlow, 24 Dec 2026: creating shops, and inviting people who already have an account.

revoke execute on function public.is_platform_admin(uuid) from public, anon;
grant execute on function public.is_platform_admin(uuid) to authenticated, service_role;

-- Someone may create their account before they are invited. They belong to no shop, and
-- can't sign up twice, so the invitation has to reach the account they already have.
-- Accounts that already belong to a shop are never moved.
-- An account that hasn't confirmed its email is linked too, but can't sign in until it has.
create or replace function public.apply_invite_to_existing_account()
returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  if new.accepted_at is not null then return new; end if;

  update public.profiles p
     set shop_id = new.shop_id, role = new.role
    from auth.users u
   where u.id = p.id
     and lower(u.email) = lower(new.email)
     and p.shop_id is null
  returning p.id into who;

  if who is not null then
    update public.invites set accepted_at = now() where id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.apply_invite_to_existing_account() from public, anon, authenticated;

drop trigger if exists on_invite_created on public.invites;
create trigger on_invite_created after insert on public.invites
for each row execute function public.apply_invite_to_existing_account();

-- Creates the shop and its owner's invitation together: both happen or neither does.
-- Only the create-shop Edge Function (service role) can call this.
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
  -- the trigger above may have accepted it already
  select * into inv from public.invites where id = inv.id;

  return jsonb_build_object(
    'shop', jsonb_build_object('id', s.id, 'name', s.name, 'created_at', s.created_at),
    'invite', jsonb_build_object('id', inv.id, 'email', inv.email, 'role', inv.role, 'accepted_at', inv.accepted_at)
  );
end $$;
revoke execute on function public.create_shop_with_owner(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_shop_with_owner(text, text, uuid) to service_role;
