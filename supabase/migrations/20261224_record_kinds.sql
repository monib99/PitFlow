-- PitFlow, 24 Dec 2026: let the database store every kind of record the app uses.
-- The 14 Dec release added stock movements, suppliers, employees, expenses and invoice
-- settings to the app, but the check from 7 Dec still refused them, so saving any of
-- those (or a sale that moved stock) failed with "Not saved".
-- Keep this list the same as KINDS in lib/store.tsx.

alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check check (kind in (
  'customers', 'vehicles', 'stock', 'quotes', 'bookings', 'tasks', 'sales', 'purchases',
  'supplierPrices', 'activity', 'movements', 'suppliers', 'employees', 'expenses', 'settings'
));

-- The helpers from 14 Dec are only for signed-in people.
revoke execute on function public.can_see_record(text, jsonb) from public, anon;
revoke execute on function public.can_write_record(text, jsonb) from public, anon;
grant execute on function public.can_see_record(text, jsonb) to authenticated;
grant execute on function public.can_write_record(text, jsonb) to authenticated;
