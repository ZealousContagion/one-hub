-- TV feed data is personal and must only be callable after server-side
-- device-cookie validation. The route uses the service-role RPC client.
revoke execute on function public.tv_feed() from public, anon, authenticated;
grant execute on function public.tv_feed() to service_role;
