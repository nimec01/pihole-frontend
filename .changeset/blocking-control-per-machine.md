---
'pihole-frontend': patch
---

Implement step 5 — per-machine blocking control:

- Pause/resume blocking for the visitor's machine only via Pi-hole group management: the client is removed from / re-added to the default group (`PUT /api/clients/{ip}`), scoped per machine.
- Pause presets (10s/1m/5m/1h) plus custom minutes, with a live countdown while paused and one-tap extend.
- Server-side disable timers auto re-enable the client after the chosen duration (and self-heal on the next status poll if Pi-hole was unreachable at expiry).
- New endpoints: `GET /api/pihole/machine/blocking`, `POST /api/pihole/machine/blocking/disable`, `POST /api/pihole/machine/blocking/enable`.
- Optional global fallback via `NUXT_PIHOLE_PER_CLIENT_BLOCKING_ENABLED=false`: actions then use `/api/dns/blocking`, the UI warns they affect ALL machines, and pause requires explicit confirmation in a modal.
- New `/blocking` page (nav: "Blocking") with the `MachineBlockingControl` component.
- Token/authentication failures surface as clear errors; polling pauses when the tab is hidden.
