# pihole-frontend

## 0.2.1

### Patch Changes

- 355330d: Fix query log incorrectly showing some blocked domains as allowed.

  Pi-hole considers `SPECIAL_DOMAIN` and `DBBUSY` query statuses as blocked (they are included in FTL's `is_blocked()` and therefore in the `blocklist` upstream filter). Our `BLOCKED_STATUSES` set was missing them, so such queries (e.g. `mask.icloud.com`) passed the "only blocked" filter but were rendered with a green "Allowed" badge. The set now mirrors FTL's blocked-status list exactly.

## 0.2.0

### Minor Changes

- 1ddc269: Initial release of the interactive Pi-hole frontend. This release covers the whole
  application:

  - **Connection & setup** — configure the Pi-hole URL and API token via `.env`
    (`NUXT_PIHOLE_URL`, `NUXT_PIHOLE_TOKEN`); server-side proxy keeps credentials out of
    the browser bundle. Unauthenticated Pi-hole instances work without a token. Health and
    auth status are surfaced in the navbar and on the overview page, and a global route
    middleware redirects to setup when Pi-hole is not configured or unreachable.
  - **Per-machine identification** — the visitor's machine is auto-detected from the
    connecting IP (honoring `X-Forwarded-For`), cross-referenced with Pi-hole's network
    devices, persisted per browser, and shown in the UI. Optional manual override via
    `NUXT_PIHOLE_MANUAL_IP_ENABLED`.
  - **Dashboard** — per-machine stats (total queries, blocked count, % blocked, top
    domains, top blocked domains, top clients) for today and all-time, clearly labeled
    "your machine", with configurable auto-refresh that pauses while the tab is hidden.
  - **Live query log** — real-time per-machine log with blocked/allowed filter and domain
    search, cursor pagination, quick block/allow actions, and configurable auto-refresh.
  - **Per-machine blocking control** — pause/resume blocking for the visitor's machine
    only via Pi-hole group management, with pause presets (10s/1m/5m/1h) and custom
    minutes, live countdown, and extend. Optional global fallback via
    `NUXT_PIHOLE_PER_CLIENT_BLOCKING_ENABLED=false`.
  - **Per-machine domain rules** — per-machine block/allow lists via Pi-hole groups, with
    conflict detection, quick actions from the query log, and duplicate/invalid entry
    rejection.
  - **Pi-hole overview (read-only)** — global status for context: blocking state,
    Pi-hole/web/API versions, and uptime.
  - **Global blocklists** — read-only view of adlists and global block/allow domain rules.
  - **UI/UX** — dark/light theme toggle, toast notifications, responsive layout, and
    daisyUI components throughout.
