---
'pihole-frontend': patch
---

Add connection & setup (step 1):

- Configure Pi-hole URL and API token via `.env` (`NUXT_PIHOLE_URL`, `NUXT_PIHOLE_TOKEN`); server-only runtime config keeps credentials out of the browser bundle.
- Server-side Pi-hole proxy with session-based auth (login, session cache, re-login on 401).
- `GET /api/pihole/health` returns reachability, authentication, and global blocking state.
- Persistent health indicator in the navbar (connected/auth failed/unreachable, blocking state, refresh).
- Setup guide with actionable steps when configuration is missing or invalid.
- Polling pauses when the page is hidden and cleans up on unmount.
