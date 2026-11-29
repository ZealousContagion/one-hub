-- The TV route validates the HttpOnly device cookie before invoking this
-- security-definer read-only aggregate. No mutations are possible.
revoke execute on function public.tv_feed() from public, anon, authenticated;
grant execute on function public.tv_feed() to anon;
