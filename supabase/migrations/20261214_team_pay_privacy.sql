-- PitFlow, 14 Dec 2026: privacy rules for Suppliers, Team & Pay, and unique invoice numbers.
-- Who can see which kind of record:
--   super admin: everything
--   manager:     everything except team members' pay (kind 'employees') and
--                payroll/staff expenses
--   staff:       day-to-day records only: no purchases, supplier prices, suppliers,
--                expenses or employees; can read but not change invoice settings

create or replace function public.can_see_record(k text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select case my_role()
    when 'superadmin' then true
    when 'manager' then k <> 'employees' and not (k = 'expenses' and coalesce(d->>'category', '') in ('Payroll', 'Staff'))
    when 'staff' then k <> all (array['purchases', 'supplierPrices', 'suppliers', 'expenses', 'employees'])
    else false
  end
$$;

create or replace function public.can_write_record(k text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select can_see_record(k, d) and (my_role() <> 'staff' or k <> 'settings')
$$;

drop policy if exists "members read records" on public.records;
drop policy if exists "members add records" on public.records;
drop policy if exists "members change records" on public.records;
drop policy if exists "managers delete records" on public.records;

create policy "members read records" on public.records for select
  using (shop_id = my_shop() and can_see_record(kind, data));
create policy "members add records" on public.records for insert
  with check (shop_id = my_shop() and can_write_record(kind, data));
create policy "members change records" on public.records for update
  using (shop_id = my_shop() and can_write_record(kind, data))
  with check (shop_id = my_shop() and can_write_record(kind, data));
create policy "managers delete records" on public.records for delete
  using (shop_id = my_shop() and my_role() in ('manager', 'superadmin') and can_see_record(kind, data));

-- Two tills can never save the same invoice number.
create unique index if not exists records_unique_invoice_number
  on public.records (shop_id, (data->>'number')) where kind = 'sales';
