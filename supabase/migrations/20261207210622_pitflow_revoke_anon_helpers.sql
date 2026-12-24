-- Copied from the live project's migration history on 24 Dec 2026 (applied 7 Dec 2026).
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.my_shop() from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.my_shop() to authenticated;
