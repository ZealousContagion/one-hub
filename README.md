# One Hub

One platform for the University of Zimbabwe Innovation Hub: room booking,
equipment tracking, reception, events with a TV display, and a student project
showcase — behind a single login.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and Supabase
(Postgres + Auth + Storage + RLS).

---

## What is inside

| Module | Route | What it does |
|---|---|---|
| Home | `/` | Today at a glance: free rooms, next event, visitors, overdue items |
| Rooms (Project 5) | `/rooms` | Day calendar per space, booking, check-in, cancel, door QR codes |
| Equipment (Project 1) | `/assets` | Item register, QR labels, check-out/return, loan history, overdue chasing |
| Reception (Project 2) | `/reception` | Visitor sign-in/out, host notification, staff availability board |
| Events + TV (Project 3) | `/events`, `/tv` | Events, RSVPs, notices, and a read-only wall display |
| Showcase (Project 4) | `/showcase` | Public project gallery, submission and admin review |
| Admin | `/admin` | People & roles, spaces, TV device, audit log, showcase review |
| Me | `/me` | Profile, password, my bookings, loans, RSVPs, notifications |

Public routes (no login): `/showcase`, `/showcase/[id]`, `/tv`, `/login`,
`/forgot-password`, `/set-password`, `/setup`.

---

## Quick start

### 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Pick the region closest to Zimbabwe (e.g. `eu-central-1`).
3. In **Authentication → Providers → Email**, turn **Enable sign ups** off. One Hub
   creates every account from **Admin → People**, so public signup is not needed
   (the database also refuses to grant a role from signup metadata, but removing
   the surface entirely is better).
4. Wait for provisioning, then open **Project Settings → API**.

### 2. Configure the environment

Copy the template and fill it in:

```powershell
cd one-hub
Copy-Item .env.example .env.local
```

```ini
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_DB_PROJECT_REF=your-project-ref
SUPABASE_DB_URL=<connection string from the Supabase Connect dialog>
NEXT_PUBLIC_APP_URL=http://localhost:3000
TV_DEVICE_TOKEN=<long random string>
TZ=Africa/Harare
```

Generate a TV key:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. Never prefix it with
`NEXT_PUBLIC_` and never commit `.env.local`.

### 3. Apply the database schema

Set `SUPABASE_DB_PROJECT_REF` and `SUPABASE_DB_URL` in `.env.local` from the
staging project's **Connect** dialog. Use the direct connection or session
pooler connection string and URL-encode the database password. The migration
runner verifies that the connection points to the configured project reference
and uses TLS with certificate verification. If Node reports an untrusted
certificate chain, download the project's root certificate from **Project
Settings → Database → SSL Configuration**, set `SUPABASE_DB_CA_CERT` to its
local file path, and retry. The runner continues to verify the server
certificate; do not disable certificate verification.

Apply the migrations in order with:

```powershell
npm run db:apply
```

The runner applies each SQL file in `supabase/migrations/` in order and stops
on the first error. It never prints the connection string. The files are:

1. `0001_schema.sql` — tables, enums, constraints, triggers
2. `0002_rls.sql` — row level security policies
3. `0003_operations.sql` — RPCs, grants, cron jobs
4. `0004_storage.sql` — storage buckets and policies
5. `0005_booking_approval_checkin.sql` — require approval before check-in

Each file is idempotent enough to re-run while developing. `0001` creates the
`bookings_no_overlap` exclusion constraint, which is what actually prevents
double-booking.

> `pg_cron` is optional. If the plan does not include it, the app runs the
> no-show sweep on each authenticated page load instead. See
> `docs/booking-rules.md`.

### 4. Seed demo data

```powershell
npm run seed
```

This creates 12 accounts and realistic Hub data: 4 spaces, 10 equipment items,
bookings, loans, visitors, 10 events, notices and 10 showcase projects.

Demo logins (all use password `OneHub2026!`):

| Role | Email |
|---|---|
| Admin | `admin@innovhub.uz.ac.zw` |
| Staff | `rudo@innovhub.uz.ac.zw` |
| Student | `tanaka@students.uz.ac.zw` |

> The seed wipes the module tables first. Never run it against a project with
> real data.

### 5. Run it

```powershell
npm run dev
```

Open <http://localhost:3000>. With no environment file the app redirects to
`/setup` and explains what is missing instead of crashing.

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run seed` | Load demo accounts and data |
| `npm run db:apply` | Apply SQL migrations to the configured Supabase project |

---

## Architecture

```
app/
  (auth)/            login, forgot-password, set-password
  (hub)/             authenticated shell + all five modules
  showcase/          public gallery (outside the auth shell)
  tv/                public wall display shell
  api/qr/…           QR PNG generation
  api/tv/feed        device-token-protected read model
  auth/callback      Supabase email link exchange
  setup/             configuration help screen
components/          design system, nav, availability bar, logo
lib/
  auth.ts            getSession / requireUser / requireStaff / requireAdmin
  supabase/          server, browser and proxy clients
  utils.ts           Harare time helpers, formatting, slugs
  upload.ts          image validation + Storage upload
supabase/migrations/ schema, RLS, operations, storage
scripts/seed.mjs     demo data
```

### Design decisions

- **Modular monolith.** One deploy, one session, one design system. Each module
  is a route group, not a separate app.
- **All writes go through `SECURITY DEFINER` RPCs.** Authorisation and business
  rules live in one place, and a booking plus its notification plus its audit
  entry succeed or fail together.
- **Reads use RLS.** Hiding a button is never the only control; the database
  re-checks every request.
- **Double-booking is a database constraint**, not an application check. See
  `docs/booking-rules.md`.
- **Roles live in `profiles`**, never in client-editable auth metadata. A trigger
  blocks self-promotion and self-unblocking.
- **The TV is a device, not a person.** It reads a token-scoped feed and cannot
  perform actions.
- **Timezone is fixed UTC+2.** Zimbabwe has no daylight saving, so wall-clock
  conversions are exact without a timezone library.

---

## Deploying

1. Push the repo to GitHub.
2. Import it into Vercel (or any Node host).
3. Add the same environment variables from `.env.local`.
4. Set `NEXT_PUBLIC_APP_URL` to the production URL (QR codes and reset links use
   it).
5. In Supabase **Authentication → URL Configuration**, add the production URL and
   `https://your-domain/auth/callback` as a redirect URL.
6. Apply all five migrations against the production project. Seed only a
   disposable staging project; never seed production or a project with real
   data.

---

## Documentation

- [`docs/booking-rules.md`](docs/booking-rules.md) — the no-double-booking and
  no-show rules, and why they are enforced in Postgres.
- [`docs/security-notes.md`](docs/security-notes.md) — auth model, RLS, audit
  log, secrets, and what the TV can see.
- [`docs/tv-setup.md`](docs/tv-setup.md) — putting the display on a screen.
- [`docs/manual-staff.md`](docs/manual-staff.md) — day-to-day staff guide.
- [`docs/manual-reception.md`](docs/manual-reception.md) — front-desk guide.

The full requirements and acceptance criteria are in
[`../PRD-One-Hub-Platform.md`](../PRD-One-Hub-Platform.md).
