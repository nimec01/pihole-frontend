---
'pihole-frontend': patch
---

Support Pi-hole instances with unauthenticated API access:

- The API token (`NUXT_PIHOLE_TOKEN`) is now optional. When omitted, the frontend connects without authenticating, so setups using Pi-hole's API mode "no password" (or custom modes exposing the needed endpoints) work out of the box.
- Health/connection status now distinguishes "Authenticated", "Unauthenticated", "Auth failed" (token set but rejected), and "Auth required" (no token set but Pi-hole demands authentication), with matching indicators in the navbar and on the home page.
- Machine detection, dashboard stats, and query log work without a token when the Pi-hole API permits unauthenticated access.
