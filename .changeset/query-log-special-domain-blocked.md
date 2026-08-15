---
'pihole-frontend': patch
---

Fix query log incorrectly showing some blocked domains as allowed.

Pi-hole considers `SPECIAL_DOMAIN` and `DBBUSY` query statuses as blocked (they are included in FTL's `is_blocked()` and therefore in the `blocklist` upstream filter). Our `BLOCKED_STATUSES` set was missing them, so such queries (e.g. `mask.icloud.com`) passed the "only blocked" filter but were rendered with a green "Allowed" badge. The set now mirrors FTL's blocked-status list exactly.
