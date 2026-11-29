-- Ensure the read-only TV aggregate is callable from both PostgREST API roles.
-- The application route separately validates the HttpOnly TV device cookie.
revoke execute on function public.tv_feed() from public;
grant execute on function public.tv_feed() to anon, authenticated;
