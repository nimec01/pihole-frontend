import type { H3Event } from 'h3';
import type {
  PiholeErrorBody,
} from './pihole';
import {
  getConfig,
  PiholeApiError,
  piholeRequest,
  throwForBadResponse,
} from './pihole';

export interface GlobalBlocklist {
  id: number;
  address: string;
  comment: string | null;
  enabled: boolean;
  status: string | null;
  domainCount: number | null;
}

export interface GlobalDomainRule {
  id: number;
  domain: string;
  comment: string | null;
  enabled: boolean;
}

export interface GlobalListsResponse {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  error: string | null;
  lists: GlobalBlocklist[];
  blocked: GlobalDomainRule[];
  allowed: GlobalDomainRule[];
  conflicts: string[];
}

interface PiholeListRecord {
  id?: number;
  address?: string;
  comment?: string | null;
  enabled?: boolean;
  status?: string | null;
  count?: number | null;
}

interface PiholeDomainRecord {
  id?: number;
  domain?: string;
  comment?: string | null;
  enabled?: boolean;
}

function baseResponse(): GlobalListsResponse {
  return {
    configured: true,
    reachable: true,
    authenticated: false,
    error: null,
    lists: [],
    blocked: [],
    allowed: [],
    conflicts: [],
  };
}

function errorResponse(err: unknown, tokenConfigured: boolean): GlobalListsResponse {
  const response = baseResponse();
  if (err instanceof PiholeApiError) {
    response.authenticated = err.status !== 401;
    response.error = err.status === 401
      ? tokenConfigured
        ? 'Authentication with Pi-hole failed. Check the configured API token.'
        : 'Pi-hole requires authentication, but no API token is configured.'
      : err.message;
    return response;
  }
  response.reachable = false;
  response.error = 'Unable to reach Pi-hole';
  return response;
}

function normalizeDomainRules(records: PiholeDomainRecord[] | undefined): GlobalDomainRule[] {
  return (records ?? []).map(record => ({
    id: record.id ?? 0,
    domain: record.domain ?? '',
    comment: record.comment ?? null,
    enabled: record.enabled ?? true,
  }));
}

function findConflicts(blocked: GlobalDomainRule[], allowed: GlobalDomainRule[]): string[] {
  const allowedSet = new Set(allowed.map(rule => rule.domain));
  return [...new Set(blocked.map(rule => rule.domain).filter(domain => allowedSet.has(domain)))];
}

export async function getGlobalLists(event: H3Event): Promise<GlobalListsResponse> {
  const { url, token } = getConfig(event);

  if (!url) {
    return {
      ...baseResponse(),
      configured: false,
      reachable: false,
      error: 'missing-config',
    };
  }

  try {
    const [listsRes, blockedRes, allowedRes] = await Promise.all([
      piholeRequest(event, '/api/lists'),
      piholeRequest(event, '/api/domains/deny/exact'),
      piholeRequest(event, '/api/domains/allow/exact'),
    ]);

    const listsBody = await listsRes.json().catch(() => null) as PiholeErrorBody & { lists?: PiholeListRecord[] };
    if (!listsRes.ok) {
      throwForBadResponse(listsRes, listsBody);
    }

    const blockedBody = await blockedRes.json().catch(() => null) as PiholeErrorBody & { domains?: PiholeDomainRecord[] };
    if (!blockedRes.ok) {
      throwForBadResponse(blockedRes, blockedBody);
    }

    const allowedBody = await allowedRes.json().catch(() => null) as PiholeErrorBody & { domains?: PiholeDomainRecord[] };
    if (!allowedRes.ok) {
      throwForBadResponse(allowedRes, allowedBody);
    }

    const lists = (listsBody?.lists ?? []).map(record => ({
      id: record.id ?? 0,
      address: record.address ?? '',
      comment: record.comment ?? null,
      enabled: record.enabled ?? true,
      status: record.status ?? null,
      domainCount: typeof record.count === 'number' ? record.count : null,
    }));
    const blocked = normalizeDomainRules(blockedBody?.domains);
    const allowed = normalizeDomainRules(allowedBody?.domains);

    return {
      ...baseResponse(),
      authenticated: true,
      lists,
      blocked,
      allowed,
      conflicts: findConflicts(blocked, allowed),
    };
  } catch (err) {
    return errorResponse(err, token !== '');
  }
}
