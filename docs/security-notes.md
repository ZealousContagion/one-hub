# Security notes

One Hub holds student records, staff availability and visitor logs, so the
security model is deliberately boring: one identity provider, one role source,
and a database that checks every request.

## Authentication

- **Supabase Auth** handles passwords. One Hub never sees or stores a password
  hash; Supabase stores bcrypt hashes and issues short-lived JWTs.
- **No self-registration.** Accounts are created by an admin from
  **Admin → People**. This matches how the Hub actually onboards people and
  keeps the user list clean. Supabase email signups should also be disabled in
  the dashboard.
- **Signup metadata is never trusted for privilege.** The `handle_new_user`
  trigger always creates a `student` profile, ignoring any `role` in
  `user_metadata`, because that field is client-controlled. When an admin picks
  a different role, the server action writes it with the service role after the
  account exists. A forged signup therefore cannot produce an admin.
- **Password reset** uses Supabase email links. The response is always the same
  whether or not the address exists, so the form cannot be used to enumerate
  accounts.
- **Initial passwords** are set by the admin and handed over in person. The app
  requires 12+ characters for any password it sets.
- **Blocked accounts** fail every policy check immediately because
  `private.is_member()` and `private.current_role()` both require
  `is_blocked = false`.

## Roles

Four roles: `admin`, `staff`, `student`, `visitor`.

- The role lives in `public.profiles`, not in `auth.users.raw_user_meta_data`.
  Metadata is client-editable; the profiles table is not.
- A `before update` trigger (`private.guard_profile_fields`) rejects any change
  to `role` or `is_blocked` unless the caller is an admin. A student cannot
  promote themselves even if they call the API directly.
- Route guards (`requireUser`, `requireStaff`, `requireAdmin`) decide what to
  render. RLS decides what data comes back. Neither is sufficient alone.

## Row Level Security

RLS is enabled on every table. The pattern:

- Reads use `private.is_member()`, which checks for a profile row that is not
  blocked.
- Writes are restricted by role and by ownership. For example, a booking can only
  be inserted for yourself unless you are staff.
- The audit log is append-only: clients have `select` for admins only, and no
  insert, update or delete grant at all. Only the security-definer trigger and
  the service role write to it.
- The `devices` table is not readable by clients at all.

Because the helpers live in the `private` schema, they are not exposed through
the PostgREST API. `execute` is revoked from `public` and granted only to
`authenticated`.

## Mutations

Every state change goes through a `SECURITY DEFINER` function in
`0003_operations.sql`. Each one:

1. Resolves the caller with `auth.uid()`.
2. Re-checks the required role (`require_member`, `require_staff`, or an explicit
   admin check).
3. Validates business rules.
4. Writes the change and its side effects in one transaction.

This means a caller cannot skip a rule by calling the table directly: the table
policies also reject the write, and the functions are the only supported path
for multi-step operations.

## Audit log

`public.audit_log` records create, update and delete on bookings, loans, assets,
visitors, events, notices, showcase projects and resources. Each row stores the
actor, action, entity, entity id, and before/after JSON.

- The trigger is `security definer`, so it records the real actor even when the
  write came through an RPC.
- Admins read it at `/admin/audit`, filterable by entity.
- It cannot be edited or deleted from the app.

## Secrets

| Variable | Exposure | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser | Public by design |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser | Safe with RLS enabled |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Bypasses RLS; used for account admin and the TV feed |
| `TV_DEVICE_TOKEN` | Server only | Bearer secret for the wall display |

`.env.local` is git-ignored. The service-role key is only imported in
`lib/supabase/server.ts` and used by admin actions and the TV route.

## The TV display

The wall display is the one place a shared screen could leak data, so it is
treated as a device:

- It authenticates with a long random token, not a user session.
- `/api/tv/feed` compares the token in constant time and calls `tv_feed()` with
  the service role. The function is not executable by `anon` or `authenticated`.
- The feed contains events, notices, room status, booking titles and bookers,
  overdue item names and staff who are out. It deliberately excludes visitor
  names, phone numbers and emails.
- Rotating the token invalidates every screen at once.

## Transport and headers

- `next.config.ts` sets `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options` and a restrictive `Permissions-Policy`.
- Uploads are limited to PNG/JPEG/WebP, 5 MB, and written under the uploader's
  user id. Storage policies enforce the same folder rule.
- The proxy (`proxy.ts`) refreshes the session cookie on every request and
  redirects unauthenticated users away from private routes.

## What is not covered

- No multi-factor authentication (Supabase supports it; out of scope for v1).
- No rate limiting on the login form beyond Supabase's own limits.
- No email delivery for visitor notifications; hosts see them in-app.
- Recurring bookings are not implemented.
