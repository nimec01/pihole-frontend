# Pi-hole Frontend

An interactive, browser-based frontend for [Pi-hole](https://pi-hole.net/) that lets
anyone who opens it manage **their own machine only** — unlike the Pi-hole admin
dashboard, which applies most settings to all machines at once.

The frontend identifies the visitor's machine by IP address and scopes stats, query
logs, blocking control, and domain rules to that single client. It is built with Nuxt 4
(Vue 3 + TypeScript), Tailwind CSS v4, and daisyUI v5.

> [!NOTE]
> This project was a implemented within two days and made heavy use of AI coding agents. There might be bugs. 

## Features

- **Overview** (`/overview`) — connection/setup status and read-only Pi-hole overview:
  blocking state, Pi-hole (core), web, and API (FTL) versions, and uptime.
- **Dashboard** (`/dashboard`) — per-machine stats: total queries, blocked count,
  % blocked, top domains, top blocked domains, and top clients (today and all-time).
- **Live query log** (`/queries`) — real-time per-machine log with blocked/allowed
  filter, domain search, and quick block/allow actions.
- **Blocking** (`/blocking`) — pause/resume blocking for the visitor's machine only,
  with presets (10s/1m/5m/1h), custom durations, and a live countdown.
- **Domain rules** (`/domains`) — per-machine block/allow lists with conflict detection.
- **Blocklists** (`/lists`) — read-only view of global adlists and domain rules.

## Requirements

- A Pi-hole **v6** instance with API access (see
  [Pi-hole docs](https://docs.pi-hole.net/)). Set the API mode to your preference; the
  frontend works with session-based auth (password or app password) and with
  unauthenticated API access.
- Node.js and `pnpm` for development.

## Getting started

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env` and set your Pi-hole instance URL (and optionally the
   API token):

   ```bash
   NUXT_PIHOLE_URL=http://192.168.1.10:8080
   NUXT_PIHOLE_TOKEN=your-pihole-password-or-app-password
   ```

   The URL and token are read server-side only and never sent to the browser.

3. Run the development server:

   ```bash
   pnpm dev
   ```

   Open http://localhost:3000 — the frontend redirects to the overview page and guides
   you through connecting to your Pi-hole instance.

## Configuration

All configuration happens through environment variables (see `.env.example` for
details):

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_PIHOLE_URL` | — | Pi-hole instance API URL (no trailing slash). |
| `NUXT_PIHOLE_TOKEN` | — | Pi-hole password or app password. Leave empty for unauthenticated API access. |
| `NUXT_PIHOLE_MANUAL_IP_ENABLED` | `false` | Show the manual machine IP override in the UI. |
| `NUXT_PIHOLE_PER_CLIENT_BLOCKING_ENABLED` | `true` | Use per-machine blocking via Pi-hole groups; set to `false` to fall back to global blocking with a warning. |
| `NUXT_PUBLIC_STATS_REFRESH_MS` | `30000` | Dashboard auto-refresh interval (ms). |
| `NUXT_PUBLIC_QUERY_LOG_REFRESH_MS` | `5000` | Query log auto-refresh interval (ms). |
| `NUXT_PUBLIC_BLOCKING_REFRESH_MS` | `10000` | Blocking status auto-refresh interval (ms). |
| `NUXT_PUBLIC_DOMAIN_RULES_REFRESH_MS` | `15000` | Domain rules auto-refresh interval (ms). |
| `NUXT_PUBLIC_OVERVIEW_REFRESH_MS` | `30000` | Overview auto-refresh interval (ms). |
| `NUXT_PUBLIC_GLOBAL_LISTS_REFRESH_MS` | `30000` | Blocklists auto-refresh interval (ms). |

Auto-refresh polling pauses while the browser tab is hidden.

## Docker

A `Dockerfile` and `docker-compose.yml` (the latter for running a local Pi-hole
instance) are included. Build and run the frontend:

```bash
docker build -t pihole-frontend .
docker run -p 3000:3000 --env-file .env pihole-frontend
```

## Development

```bash
pnpm dev        # dev server on :3000
pnpm build      # production build
pnpm typecheck  # Nuxt prepare + vue-tsc typecheck
pnpm lint       # eslint
pnpm test       # vitest unit tests + playwright e2e tests
```

## How per-machine blocking works

Pi-hole's native enable/disable blocking is global. To scope it to one machine, the
frontend uses Pi-hole v6 **group management**: the visitor's client is assigned to a
group, and pausing/resuming blocking moves the client between groups (or toggles group
membership). When group management isn't available, the global fallback
(`NUXT_PIHOLE_PER_CLIENT_BLOCKING_ENABLED=false`) uses `/api/dns/blocking` and warns
that the action affects all machines.

> **Note:** When serving behind a reverse proxy, forward the real client IP (e.g. via
> `X-Forwarded-For`) so the frontend detects the visitor's machine and not the proxy's
> address.

## License

[AGPL-3.0-or-later](LICENSE)
