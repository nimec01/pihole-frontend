---
'pihole-frontend': minor
---

Add a read-only view of Pi-hole's global blocklists and domain rules:

- New `/lists` page ("Blocklists" in the nav) showing all adlists with their enabled
  state, domain count and comment, plus the global block (deny) and allow domain rules
  and any conflicts between them.
- Backed by a new `GET /api/pihole/global/lists` endpoint that reads `/api/lists`,
  `/api/domains/deny/exact` and `/api/domains/allow/exact`.
- Configurable auto-refresh via `NUXT_PUBLIC_GLOBAL_LISTS_REFRESH_MS`
  (default 30 seconds).
