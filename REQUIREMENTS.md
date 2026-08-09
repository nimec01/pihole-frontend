# Pi-hole Frontend — Requirements

A browser-based frontend for [Pi-hole](https://pi-hole.net/) that lets a single user
configure blocking for **their own machine only**. Unlike the Pi-hole admin dashboard
(which applies most settings to all machines at once), this frontend scopes queries,
stats, and blocking to a single client (identified by IP address).

## Background & key constraint

- Pi-hole's native enable/disable blocking is **global** — there is no per-client
  toggle in the API.
- To achieve per-machine blocking, this project relies on Pi-hole 6 **group
  management**: a client is assigned to a group, and enabling/disabling blocking for
  the machine means moving that client between groups (or toggling group membership).
- Where the group approach is not sufficient (e.g. an action is only available
  globally via the API), the UI must clearly state that the action affects **all**
  machines.

## 1. Connection & setup

**FR-1.1** The user can configure the Pi-hole instance URL and API token in a config
file (e.g. `.env`) or in the UI settings. Credentials must never be hardcoded in
committed code or logged.

**FR-1.2** The UI shows a persistent health/status indicator:
- Pi-hole reachable/unreachable
- API authentication OK/failed
- Blocking enabled/disabled (global state)

**FR-1.3** Invalid or missing configuration surfaces a clear, actionable message in
the UI instead of silent failures.

## 2. Per-machine identification

**FR-2.1** The frontend auto-detects the user's machine IP from the Pi-hole network
API (`/api/network`) and the local machine's network interfaces.

**FR-2.2** The user can manually override the machine IP (e.g. when the machine has
multiple interfaces or a static IP is preferred).

**FR-2.3** The detected/selected IP is persisted and shown in the UI so the user
always knows which machine is being managed.

## 3. Dashboard (my machine only)

**FR-3.1** Dashboard shows stats **filtered to the user's machine IP only**:
- total queries
- blocked count
- percentage blocked
- top domains (all-time and today)
- top blocked domains
- top clients

**FR-3.2** Stats auto-refresh at a configurable interval while the page is visible.

**FR-3.3** The dashboard clearly labels all numbers as "your machine" to avoid
confusion with global Pi-hole stats.

## 4. Live query log (my machine only)

**FR-4.1** Realtime list of queries from the user's machine IP, with status
(blocked/allowed), timestamp, domain, and (where available) reason for blocking.

**FR-4.2** The log can be filtered by status (blocked/allowed) and searched by
domain.

**FR-4.3** Each row offers quick actions: block or allow the domain (see FR-6).

## 5. Blocking control (core feature)

**FR-5.1** The user can **disable blocking for their machine** for a chosen duration
(quick presets e.g. 10s/1m/5m/1h plus custom minutes), implemented via Pi-hole group
management.

**FR-5.2** The user can re-enable blocking immediately.

**FR-5.3** While disabled, the UI shows a live countdown of remaining time and offers
to extend the duration.

**FR-5.4** The UI must not claim a per-machine disable is active if it could only be
performed globally — in that case it warns that the action affects all machines and
requires explicit confirmation.

## 6. Per-machine domain rules

**FR-6.1** The user can add a domain to their machine's blocklist and remove a domain
from it.

**FR-6.2** The user can add a domain to their machine's allowlist and remove a domain
from it.

**FR-6.3** Rule changes made from the live query log (FR-4.3) update these lists and
show immediate feedback.

**FR-6.4** Duplicate/conflicting rules (domain present in both lists) are surfaced to
the user.

## 7. Pi-hole overview (read-only)

**FR-7.1** Read-only global status: blocking state, Pi-hole version, API version,
uptime.

**FR-7.2** Global overview must not expose admin-level controls; it exists purely for
context.

## 8. UI/UX

**FR-8.1** Dark/light theme toggle (daisyUI), persisted across sessions.

**FR-8.2** Toast notifications confirm successful actions and surface errors.

**FR-8.3** Layout is responsive and usable on desktop and mobile.

## Non-functional requirements

**NFR-1** The Pi-hole URL and API token are never exposed to the browser when they can
be proxied through the server (Nuxt server API routes).

**NFR-2** Long-running polling uses cancellation (e.g. `useFetch`/`$fetch` with
proper cleanup, page-visibility pause) so no timers/requests leak when leaving pages.

**NFR-3** The API token is validated before any destructive action (block/disable)
and errors are surfaced to the user.

**NFR-4** The UI degrades gracefully when Pi-hole is offline: cached data where
possible, clear offline indicator, and no crashes.

## Out of scope (v1)

- Multi-user / multi-machine management
- Pi-hole adlist / regex / DHCP / DNS record administration
- Mobile app or native client
- Blocking that is truly per-machine at the DNS level (not achievable via the
  standard Pi-hole API)
