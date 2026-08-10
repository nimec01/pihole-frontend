---
'pihole-frontend': patch
---

Implement step 6 — per-machine domain rules:

- Per-machine block and allow lists via Pi-hole group management: each machine gets its
  own group (`pihole-frontend-<ip>`), rules are assigned only to that group, and the
  client is made a member so rules apply to that machine only.
- New endpoints: `GET /api/pihole/machine/domain-rules`, `POST /api/pihole/machine/domain-rules`
  (add), `DELETE /api/pihole/machine/domain-rules` (remove). Removal is guarded so global
  lists can never be deleted by accident.
- New `/domains` page ("Domain rules" in the nav) to add/remove block and allow rules,
  with immediate feedback.
- Query log quick actions are now live (FR-4.3): each row can block/allow its domain and
  remove it again; buttons reflect the current rule state and conflicts are flagged.
- Conflicts (domain on both lists) are detected and surfaced on both pages, noting that
  allow rules take precedence.
- Duplicate and invalid entries are rejected with clear messages; token failures surface
  as errors.
