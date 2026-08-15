import type { H3Event } from 'h3';
import { getRequestIP } from 'h3';

export interface PiholeConfig {
  url: string;
  token: string;
  manualIpEnabled: boolean;
  perClientBlockingEnabled: boolean;
}

interface PiholeSession {
  sid: string;
  expiresAt: number;
}

export interface PiholeErrorBody {
  error?: {
    key?: string;
    message?: string;
  };
}

export class PiholeApiError extends Error {
  readonly status: number;
  readonly key: string;

  constructor(message: string, status: number, key = '') {
    super(message);
    this.name = 'PiholeApiError';
    this.status = status;
    this.key = key;
  }
}

export interface PiholeHealth {
  configured: boolean;
  tokenConfigured: boolean;
  url: string;
  reachable: boolean;
  authenticated: boolean;
  blocking: 'enabled' | 'disabled' | null;
  error: string | null;
}

let session: PiholeSession | null = null;
let loginPromise: Promise<string> | null = null;

const SESSION_EXPIRY_BUFFER_SECONDS = 60;

function isEnabled(value: unknown): boolean {
  return value === true || value === 'true';
}

export function getConfig(event?: H3Event): PiholeConfig {
  const { pihole } = event ? useRuntimeConfig(event) : useRuntimeConfig();
  return {
    url: (pihole.url ?? '').replace(/\/+$/, ''),
    token: pihole.token ?? '',
    manualIpEnabled: isEnabled(pihole.manualIpEnabled),
    perClientBlockingEnabled: isEnabled(pihole.perClientBlockingEnabled),
  };
}

function isUnauthorized(res: Response): boolean {
  return res.status === 401;
}

async function login(event?: H3Event): Promise<string> {
  const { url, token } = getConfig(event);
  const res = await fetch(`${url}/api/auth`, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: token }),
  });
  const body = await res.json().catch(() => null) as PiholeErrorBody & { session?: { sid?: string; validity?: number } };
  if (!res.ok || !body?.session?.sid) {
    throw new PiholeApiError(
      body?.error?.message ?? 'Authentication with Pi-hole failed',
      res.status,
      body?.error?.key,
    );
  }
  const validity = body.session.validity ?? 0;
  session = {
    sid: body.session.sid,
    expiresAt: Date.now() + Math.max(0, (validity - SESSION_EXPIRY_BUFFER_SECONDS)) * 1000,
  };
  return session.sid;
}

async function getSid(event?: H3Event): Promise<string> {
  if (session && session.expiresAt > Date.now()) {
    return session.sid;
  }
  session = null;
  if (loginPromise) {
    return loginPromise;
  }
  loginPromise = login(event).finally(() => {
    loginPromise = null;
  });
  return loginPromise;
}

export async function piholeRequest(event: H3Event | undefined, path: string, options: RequestInit = {}): Promise<Response> {
  const { url, token } = getConfig(event);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  let res: Response;
  if (token) {
    headers.set('X-FTL-SID', await getSid(event));
    res = await fetch(`${url}${path}`, { ...options, headers });
    if (isUnauthorized(res)) {
      session = null;
      headers.set('X-FTL-SID', await getSid(event));
      res = await fetch(`${url}${path}`, { ...options, headers });
    }
  } else {
    res = await fetch(`${url}${path}`, { ...options, headers });
  }

  return res;
}

export async function checkPiholeHealth(event: H3Event): Promise<PiholeHealth> {
  const { url, token } = getConfig(event);

  if (!url) {
    return {
      configured: false,
      tokenConfigured: token !== '',
      url,
      reachable: false,
      authenticated: false,
      blocking: null,
      error: 'missing-config',
    };
  }

  try {
    const res = await piholeRequest(event, '/api/dns/blocking');
    const body = await res.json().catch(() => null) as PiholeErrorBody & { blocking?: string };
    if (!res.ok) {
      const message = token
        ? body?.error?.message ?? `Pi-hole API error (${res.status})`
        : 'Pi-hole requires authentication, but no API token is configured';
      return {
        configured: true,
        tokenConfigured: token !== '',
        url,
        reachable: true,
        authenticated: false,
        blocking: null,
        error: message,
      };
    }
    return {
      configured: true,
      tokenConfigured: token !== '',
      url,
      reachable: true,
      authenticated: token !== '',
      blocking: body?.blocking === 'enabled' ? 'enabled' : body?.blocking === 'disabled' ? 'disabled' : null,
      error: null,
    };
  } catch (err) {
    if (err instanceof PiholeApiError && err.status === 401) {
      return {
        configured: true,
        tokenConfigured: token !== '',
        url,
        reachable: true,
        authenticated: false,
        blocking: null,
        error: 'Authentication failed: invalid Pi-hole token',
      };
    }
    return {
      configured: true,
      tokenConfigured: token !== '',
      url,
      reachable: false,
      authenticated: false,
      blocking: null,
      error: 'Unable to reach Pi-hole',
    };
  }
}

export interface PiholeQueryEntry {
  id: number;
  time: number;
  type: string;
  domain: string;
  status: string | null;
  blocked: boolean;
  reason: string | null;
  clientIp: string;
  clientName: string | null;
  upstream: string | null;
  replyType: string | null;
}

export interface PiholeQueryLogResponse {
  configured: boolean;
  reachable: boolean;
  ip: string | null;
  error: string | null;
  entries: PiholeQueryEntry[];
  recordsTotal: number;
  recordsFiltered: number;
  recordsRemaining: number;
  hasMore: boolean;
}

export interface MachineStatsDomain {
  domain: string;
  count: number;
}

export interface MachineStatsClient {
  ip: string;
  name: string | null;
  count: number;
  blocked: number;
}

export interface MachineStatsRange {
  total: number;
  blocked: number;
  percentBlocked: number;
  approximate: boolean;
  topDomains: MachineStatsDomain[];
  topBlockedDomains: MachineStatsDomain[];
  topClients: MachineStatsClient[];
}

export interface MachineStatsResponse {
  configured: boolean;
  reachable: boolean;
  ip: string | null;
  error: string | null;
  today: MachineStatsRange | null;
  allTime: MachineStatsRange | null;
}

interface PiholeRawQuery {
  id?: number;
  time?: number;
  type?: string;
  domain?: string;
  status?: string | null;
  client?: { ip?: string; name?: string | null };
  upstream?: string | null;
  reply?: { type?: string | null };
}

interface PiholeQueriesResponse {
  queries?: PiholeRawQuery[];
  cursor?: number;
  recordsTotal?: number;
  recordsFiltered?: number;
}

const BLOCKED_STATUSES: ReadonlySet<string> = new Set([
  'GRAVITY',
  'REGEX',
  'DENYLIST',
  'EXTERNAL_BLOCKED_IP',
  'EXTERNAL_BLOCKED_NULL',
  'EXTERNAL_BLOCKED_NXRA',
  'EXTERNAL_BLOCKED_EDE15',
  'GRAVITY_CNAME',
  'REGEX_CNAME',
  'DENYLIST_CNAME',
  'SPECIAL_DOMAIN',
  'DBBUSY',
]);

const STATUS_REASON: Readonly<Record<string, string>> = {
  GRAVITY: 'Blocked by gravity (adlist)',
  REGEX: 'Blocked by a regex filter',
  DENYLIST: 'Blocked by an exact deny-list rule',
  EXTERNAL_BLOCKED_IP: 'Blocked by upstream (blocking page IP)',
  EXTERNAL_BLOCKED_NULL: 'Blocked by upstream (null reply)',
  EXTERNAL_BLOCKED_NXRA: 'Blocked by upstream (NXDOMAIN)',
  EXTERNAL_BLOCKED_EDE15: 'Blocked by upstream (extended DNS error)',
  GRAVITY_CNAME: 'Blocked during CNAME inspection (gravity)',
  REGEX_CNAME: 'Blocked during CNAME inspection (regex)',
  DENYLIST_CNAME: 'Blocked during CNAME inspection (deny-list)',
  FORWARDED: 'Forwarded to upstream',
  CACHE: 'Replied from cache',
  SPECIAL_DOMAIN: 'Special domain (local)',
  CACHE_STALE: 'Replied from stale cache',
  RETRIED: 'Retried query',
  RETRIED_DNSSEC: 'Retried query (DNSSEC)',
  IN_PROGRESS: 'Query in progress',
  DBBUSY: 'Database busy',
};

const QUERY_LOG_LENGTH = 100;
const DASHBOARD_MAX_QUERIES = 20_000;
const DB_START_TIMESTAMP = 946_684_800; // 2000-01-01T00:00:00Z

function isBlockedStatus(status: string | null): boolean {
  return status !== null && BLOCKED_STATUSES.has(status);
}

function reasonForStatus(status: string | null): string | null {
  if (!status) {
    return null;
  }
  return STATUS_REASON[status] ?? (BLOCKED_STATUSES.has(status) ? 'Blocked by Pi-hole' : null);
}

function normalizeQuery(raw: PiholeRawQuery): PiholeQueryEntry {
  const status = raw.status ?? null;
  return {
    id: raw.id ?? 0,
    time: raw.time ?? 0,
    type: raw.type ?? '',
    domain: raw.domain ?? '',
    status,
    blocked: isBlockedStatus(status),
    reason: reasonForStatus(status),
    clientIp: raw.client?.ip ?? '',
    clientName: raw.client?.name ?? null,
    upstream: raw.upstream ?? null,
    replyType: raw.reply?.type ?? null,
  };
}

export interface MachineIpInfo {
  ip: string;
  known: boolean;
  name: string | null;
  hwaddr: string | null;
}

export interface MachineIpResponse {
  configured: boolean;
  reachable: boolean;
  manualEnabled: boolean;
  detected: MachineIpInfo | null;
  error: string | null;
}

interface PiholeNetworkDevice {
  hwaddr?: string;
  ips?: Array<{ ip?: string; name?: string | null }>;
}

function normalizeClientIp(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const ip = raw.replace(/^::ffff:/, '');
  return ip === '' ? null : ip;
}

export async function detectMachineIps(event: H3Event): Promise<MachineIpResponse> {
  const { url, manualIpEnabled } = getConfig(event);

  if (!url) {
    return {
      configured: false,
      reachable: false,
      manualEnabled: manualIpEnabled,
      detected: null,
      error: 'missing-config',
    };
  }

  const clientIp = normalizeClientIp(
    getRequestIP(event, { xForwardedFor: true }) ?? event.node?.req?.socket?.remoteAddress,
  );
  if (!clientIp) {
    return {
      configured: true,
      reachable: false,
      manualEnabled: manualIpEnabled,
      detected: null,
      error: 'Could not determine the connecting client IP',
    };
  }

  const known = new Map<string, { name: string | null; hwaddr: string | null }>();
  let reachable = true;
  let error: string | null = null;

  try {
    const res = await piholeRequest(event, '/api/network/devices?max_devices=100&max_addresses=20');
    const body = await res.json().catch(() => null) as PiholeErrorBody & { devices?: PiholeNetworkDevice[] };
    if (!res.ok) {
      throw new PiholeApiError(
        body?.error?.message ?? `Pi-hole API error (${res.status})`,
        res.status,
        body?.error?.key,
      );
    }
    for (const device of body?.devices ?? []) {
      for (const entry of device.ips ?? []) {
        if (entry.ip && !known.has(entry.ip)) {
          known.set(entry.ip, {
            name: entry.name ?? null,
            hwaddr: device.hwaddr ?? null,
          });
        }
      }
    }
  } catch (err) {
    reachable = false;
    error = err instanceof PiholeApiError ? err.message : 'Unable to reach Pi-hole';
  }

  const info = known.get(clientIp);
  return {
    configured: true,
    reachable,
    manualEnabled: manualIpEnabled,
    detected: {
      ip: clientIp,
      known: info !== undefined,
      name: info?.name ?? null,
      hwaddr: info?.hwaddr ?? null,
    },
    error,
  };
}

export function throwForBadResponse(res: Response, body: PiholeErrorBody | null) {
  throw new PiholeApiError(
    body?.error?.message ?? `Pi-hole API error (${res.status})`,
    res.status,
    body?.error?.key,
  );
}

async function fetchQueryCount(
  event: H3Event,
  ip: string,
  from: number,
  until: number,
  upstream?: 'blocklist',
): Promise<number> {
  const query = new URLSearchParams({
    client_ip: ip,
    from: String(from),
    until: String(until),
    length: '1',
  });
  if (upstream) {
    query.set('upstream', upstream);
  }
  const res = await piholeRequest(event, `/api/queries?${query.toString()}`);
  const body = await res.json().catch(() => null) as PiholeErrorBody & PiholeQueriesResponse;
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
  return body.recordsFiltered ?? 0;
}

async function fetchClientQueries(
  event: H3Event,
  ip: string,
  from: number,
  until: number,
  max: number,
): Promise<PiholeQueryEntry[]> {
  const pageSize = Math.min(10_000, max);
  const entries: PiholeQueryEntry[] = [];
  let cursor: number | undefined;

  while (entries.length < max) {
    const query = new URLSearchParams({
      client_ip: ip,
      from: String(from),
      until: String(until),
      length: String(pageSize),
    });
    if (cursor !== undefined) {
      query.set('cursor', String(cursor));
      query.set('start', '1');
    }
    const res = await piholeRequest(event, `/api/queries?${query.toString()}`);
    const body = await res.json().catch(() => null) as PiholeErrorBody & PiholeQueriesResponse;
    if (!res.ok) {
      throwForBadResponse(res, body);
    }
    const page = (body.queries ?? []).map(normalizeQuery);
    if (page.length === 0) {
      break;
    }
    entries.push(...page);
    if (page.length < pageSize) {
      break;
    }
    const lastEntry = page.at(-1);
    if (!lastEntry) {
      break;
    }
    cursor = lastEntry.id;
  }

  return entries;
}

function topCounts(entries: PiholeQueryEntry[], key: (entry: PiholeQueryEntry) => string, limit: number): MachineStatsDomain[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const value = key(entry);
    if (!value) {
      continue;
    }
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([domain, count]) => ({ domain, count }));
}

async function collectRange(event: H3Event, ip: string, from: number, until: number): Promise<MachineStatsRange> {
  const [total, blocked, entries] = await Promise.all([
    fetchQueryCount(event, ip, from, until),
    fetchQueryCount(event, ip, from, until, 'blocklist'),
    fetchClientQueries(event, ip, from, until, DASHBOARD_MAX_QUERIES),
  ]);
  const approximate = entries.length >= DASHBOARD_MAX_QUERIES;
  return {
    total,
    blocked,
    percentBlocked: total > 0 ? Math.round((blocked / total) * 1000) / 10 : 0,
    approximate,
    topDomains: topCounts(entries, entry => entry.domain, 10),
    topBlockedDomains: topCounts(entries.filter(entry => entry.blocked), entry => entry.domain, 10),
    topClients: [{
      ip,
      name: entries[0]?.clientName ?? null,
      count: total,
      blocked,
    }],
  };
}

export async function getMachineStats(event: H3Event, ip: string): Promise<MachineStatsResponse> {
  const { url } = getConfig(event);
  if (!url) {
    return {
      configured: false,
      reachable: false,
      ip,
      error: 'missing-config',
      today: null,
      allTime: null,
    };
  }

  const now = Date.now();
  const until = Math.floor(now / 1000) + 1;
  const startOfToday = Math.floor(new Date(new Date().toDateString()).getTime() / 1000);

  try {
    const [today, allTime] = await Promise.all([
      collectRange(event, ip, startOfToday, until),
      collectRange(event, ip, DB_START_TIMESTAMP, until),
    ]);
    return {
      configured: true,
      reachable: true,
      ip,
      error: null,
      today,
      allTime,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      ip,
      error: err instanceof PiholeApiError ? err.message : 'Unable to reach Pi-hole',
      today: null,
      allTime: null,
    };
  }
}

export interface PiholeQueryLogFilters {
  status?: 'blocked' | 'allowed';
  search?: string;
  cursor?: number;
}

export async function getMachineQueryLog(
  event: H3Event,
  ip: string,
  filters: PiholeQueryLogFilters = {},
): Promise<PiholeQueryLogResponse> {
  const { url } = getConfig(event);
  if (!url) {
    return {
      configured: false,
      reachable: false,
      ip,
      error: 'missing-config',
      entries: [],
      recordsTotal: 0,
      recordsFiltered: 0,
      recordsRemaining: 0,
      hasMore: false,
    };
  }

  const query = new URLSearchParams({
    client_ip: ip,
    length: String(QUERY_LOG_LENGTH + 1),
  });
  if (filters.status === 'blocked') {
    query.set('upstream', 'blocklist');
  }
  if (filters.status === 'allowed') {
    query.set('upstream', 'permitted');
  }
  if (filters.search) {
    query.set('domain', `*${filters.search}*`);
  }
  if (filters.cursor) {
    query.set('cursor', String(filters.cursor));
    query.set('start', '1');
  }

  try {
    const res = await piholeRequest(event, `/api/queries?${query.toString()}`);
    const body = await res.json().catch(() => null) as PiholeErrorBody & PiholeQueriesResponse;
    if (!res.ok) {
      throwForBadResponse(res, body);
    }
    const rawEntries = (body.queries ?? []).map(normalizeQuery);
    const hasMore = rawEntries.length > QUERY_LOG_LENGTH;
    const entries = rawEntries.slice(0, QUERY_LOG_LENGTH);
    const recordsTotal = body.recordsTotal ?? 0;
    const recordsFiltered = body.recordsFiltered ?? 0;
    return {
      configured: true,
      reachable: true,
      ip,
      error: null,
      entries,
      recordsTotal,
      recordsFiltered,
      recordsRemaining: hasMore ? Math.max(0, recordsFiltered - entries.length) : 0,
      hasMore,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      ip,
      error: err instanceof PiholeApiError ? err.message : 'Unable to reach Pi-hole',
      entries: [],
      recordsTotal: 0,
      recordsFiltered: 0,
      recordsRemaining: 0,
      hasMore: false,
    };
  }
}
