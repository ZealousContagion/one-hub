# Hub TV setup

The display is a read-only, auto-rotating board for a screen on the Hub wall. It
shows today's events, active notices, room status, overdue equipment, staff who
are away, and the featured project.

## 1. Set the device key

Add a long random string to `.env.local` (and to your host's environment):

```ini
TV_DEVICE_TOKEN=8f3c1d9a7b2e4f6c0a5d8e1b3c7f9a2d
```

Generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Restart the server after changing it.

## 2. Open the display link

Sign in as an admin and go to **Admin → TV**. The page shows the secure activation link:

```
https://your-domain/tv/access?key=8f3c1d9a7b2e4f6c0a5d8e1b3c7f9a2d
```

Open that on the TV browser or an HDMI stick. The activation request validates the
key once, stores it in an HttpOnly cookie, and redirects to `/tv`. The key is not
included in subsequent TV feed requests or the browser history.

Without a valid key the screen shows **Display not authorised** and no data.

## 3. Put it on the wall

1. Press **F11** for full screen.
2. Disable the screen saver and sleep in the operating system.
3. Set the browser to reopen the link after a restart.
4. If the screen is on a different network, make sure it can reach the deployed
   app URL.

## What it shows

| Slide | Content |
|---|---|
| Today at the Hub | Up to four events with start time, title and venue |
| Noticeboard | Up to three active notices, most recent first |
| Rooms right now | Each active space: in use until, or free with the next booking |
| Overdue equipment | Item, borrower and due time (only when something is late) |
| Who is not in | Staff marked out, on leave or working from home |
| Project of the month | The featured approved showcase project |

Slides rotate every 14 seconds. Data refreshes every 20 seconds. The footer shows
a live/reconnecting indicator, the next event with a countdown, and the clock in
Harare time.

## Behaviour when the network drops

The display keeps the last good slide and shows **Reconnecting…** in the footer.
It does not blank the wall. When the API returns, it resumes automatically.

## Rotating or revoking the key

Change `TV_DEVICE_TOKEN` and restart. Every screen using the old key immediately
stops working. Update the TV browser to the new link.

The `devices` table also supports per-device hashed tokens (used by
`/api/tv/feed`), but the v1 admin UI only surfaces the environment key. Per-device
token generation is a future addition.

## Privacy

The feed is built to be safe on a public wall:

- No visitor names, phone numbers or emails.
- No staff contact details.
- Booking titles and booker names are included because the Hub already announces
  them at the desk; remove that from `tv_feed()` if your policy differs.

See `docs/security-notes.md` for the full access model.
