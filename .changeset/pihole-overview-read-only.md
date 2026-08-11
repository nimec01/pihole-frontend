---
'pihole-frontend': patch
---

Implement step 7 — Pi-hole overview (read-only):

- New read-only `/overview` page (nav: "Overview") showing global status purely for context:
  blocking state, Pi-hole (core) version, web version, API (FTL) version, and uptime.
- New endpoint `GET /api/pihole/overview` aggregating `/api/dns/blocking`,
  `/api/info/version`, and `/api/info/ftl`; no admin-level controls are exposed.
- Auth/reachability failures surface as clear warnings/errors; polling pauses when the
  tab is hidden.
