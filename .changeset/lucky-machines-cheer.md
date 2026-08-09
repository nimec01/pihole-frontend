---
'pihole-frontend': patch
---

Add per-machine identification (step 2):

- Server-side detection of the **connecting client's IP** (from the request, honoring `X-Forwarded-For`), cross-referenced with Pi-hole's `/api/network/devices` to confirm it as a known client and attach the recorded name.
- `GET /api/pihole/machine/ip` returns a single detected IP (plus whether Pi-hole knows it) instead of a candidate list.
- The managed machine address is auto-selected on first visit, persisted per browser in `localStorage`, and shown on the home page.
- Manual override lets the visitor set a different IP (validated), gated behind `NUXT_PIHOLE_MANUAL_IP_ENABLED` (disabled by default); overrides apply only to the visitor's own browser.
