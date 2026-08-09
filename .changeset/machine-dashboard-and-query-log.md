---
'pihole-frontend': patch
---

Add machine dashboard and live query log (steps 3 & 4):

- `GET /api/pihole/machine/stats` returns dashboard stats **scoped to the visitor's machine IP only** (total queries, blocked count, % blocked, top domains, top blocked domains, top clients) for both today and all-time. Counts come from Pi-hole's `client_ip`-filtered query API, since the global database-stats endpoints cannot be filtered per client.
- `GET /api/pihole/machine/queries` returns the machine's live query log (status, timestamp, domain, type, and a human-readable blocking reason when available), with status (blocked/allowed) and domain-search filters plus cursor pagination.
- New `/dashboard` page (stats, auto-refresh, "your machine" labeling) and `/queries` page (live log with filters, load-older pagination, block/allow quick-action buttons disabled pending step 6).
- Polling in both pages pauses while the tab is hidden and is cleaned up on navigation (NFR-2). Intervals are configurable via `NUXT_PUBLIC_STATS_REFRESH_MS` and `NUXT_PUBLIC_QUERY_LOG_REFRESH_MS`.
- Navigation links added to the navbar layout.
