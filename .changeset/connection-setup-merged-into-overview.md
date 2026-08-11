---
'pihole-frontend': minor
---

Merge the connection setup page into the overview page:

- The `/` home page is removed; connection status, the setup guide (when `NUXT_PIHOLE_URL`
  is missing), and the "Your machine" detection section now live on `/overview`, which is
  the first navbar link and the new landing page (the old `/` URL redirects there).
- A global route middleware redirects every page to `/overview` when Pi-hole is not
  configured (missing `NUXT_PIHOLE_URL`) or unreachable, so setup/connection issues are
  surfaced in one place instead of as per-page errors.
