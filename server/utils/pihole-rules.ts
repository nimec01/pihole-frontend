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

export type DomainRuleType = 'block' | 'allow';

export interface MachineDomainRule {
  id: number;
  domain: string;
  comment: string | null;
  enabled: boolean;
}

export interface MachineDomainRulesResponse {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  ip: string | null;
  error: string | null;
  blocked: MachineDomainRule[];
  allowed: MachineDomainRule[];
  conflicts: string[];
}

const GROUP_PREFIX = 'pihole-frontend-';
const RULE_COMMENT = 'Added via Pi-hole Frontend';

function baseResponse(ip: string | null): MachineDomainRulesResponse {
  return {
    configured: true,
    reachable: true,
    authenticated: false,
    ip,
    error: null,
    blocked: [],
    allowed: [],
    conflicts: [],
  };
}

export function missingRulesIpResponse(): MachineDomainRulesResponse {
  return {
    ...baseResponse(null),
    reachable: false,
    error: 'Missing machine IP',
  };
}

export function invalidRequestResponse(ip: string | null, error: string): MachineDomainRulesResponse {
  return {
    ...baseResponse(ip),
    error,
  };
}

function errorResponse(ip: string, err: unknown): MachineDomainRulesResponse {
  const response = baseResponse(ip);
  if (err instanceof PiholeApiError) {
    response.authenticated = err.status !== 401;
    response.error = err.status === 401
      ? 'Authentication with Pi-hole failed. Check the configured API token.'
      : err.message;
    return response;
  }
  response.reachable = false;
  response.error = 'Unable to reach Pi-hole';
  return response;
}

export function normalizeRuleDomain(input: string): string | null {
  const normalized = input.trim().toLowerCase().replace(/\.+$/, '');
  if (
    normalized === ''
    || normalized.length > 253
    || /[\s/\\]/.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

function machineGroupName(ip: string): string {
  return `${GROUP_PREFIX}${ip}`;
}

interface PiholeGroupRecord {
  id?: number;
  name?: string;
}

async function findMachineGroupId(event: H3Event | undefined, ip: string): Promise<number | null> {
  const name = machineGroupName(ip);
  const res = await piholeRequest(event, '/api/groups');
  const body = await res.json().catch(() => null) as PiholeErrorBody & { groups?: PiholeGroupRecord[] };
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
  const found = (body?.groups ?? []).find(group => group.name === name);
  return found?.id ?? null;
}

async function ensureMachineGroupId(event: H3Event | undefined, ip: string): Promise<number> {
  const existing = await findMachineGroupId(event, ip);
  if (existing !== null) {
    return existing;
  }
  const name = machineGroupName(ip);
  const create = await piholeRequest(event, '/api/groups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, comment: 'Created by Pi-hole Frontend', enabled: true }),
  });
  const createBody = await create.json().catch(() => null) as PiholeErrorBody | null;
  if (!create.ok) {
    throwForBadResponse(create, createBody);
  }
  const created = await findMachineGroupId(event, ip);
  if (created === null) {
    throw new PiholeApiError(
      createBody?.error?.message ?? `Could not create the machine group in Pi-hole (${create.status})`,
      create.status,
      createBody?.error?.key,
    );
  }
  return created;
}

interface PiholeClientRecord {
  client?: string;
  groups?: number[];
}

async function addMachineGroupToClient(event: H3Event | undefined, ip: string, groupId: number): Promise<void> {
  const res = await piholeRequest(event, `/api/clients/${encodeURIComponent(ip)}`);
  const body = await res.json().catch(() => null) as PiholeErrorBody & { clients?: PiholeClientRecord[] };
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
  const record = (body?.clients ?? []).find(client => client.client === ip);
  const groups = record?.groups ?? [0];
  if (groups.includes(groupId)) {
    return;
  }
  const put = await piholeRequest(event, `/api/clients/${encodeURIComponent(ip)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groups: [...groups, groupId] }),
  });
  const putBody = await put.json().catch(() => null) as PiholeErrorBody | null;
  if (!put.ok) {
    throwForBadResponse(put, putBody);
  }
}

interface PiholeDomainRecord {
  id?: number;
  domain?: string;
  comment?: string | null;
  groups?: number[];
  enabled?: boolean;
}

function listTypeLabel(type: DomainRuleType): string {
  return type === 'block' ? 'blocklist' : 'allowlist';
}

function domainsPathFor(type: DomainRuleType): string {
  return `/api/domains/${type === 'block' ? 'deny' : 'allow'}/exact`;
}

async function fetchDomainsOfType(
  event: H3Event | undefined,
  type: DomainRuleType,
): Promise<PiholeDomainRecord[]> {
  const res = await piholeRequest(event, domainsPathFor(type));
  const body = await res.json().catch(() => null) as PiholeErrorBody & { domains?: PiholeDomainRecord[] };
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
  return body?.domains ?? [];
}

async function findDomainRule(
  event: H3Event | undefined,
  type: DomainRuleType,
  domain: string,
): Promise<PiholeDomainRecord | null> {
  const res = await piholeRequest(event, `${domainsPathFor(type)}/${encodeURIComponent(domain)}`);
  const body = await res.json().catch(() => null) as PiholeErrorBody & { domains?: PiholeDomainRecord[] };
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
  return (body?.domains ?? []).find(record => record.domain === domain) ?? null;
}

async function fetchRulesForGroup(
  event: H3Event | undefined,
  groupId: number | null,
  type: DomainRuleType,
): Promise<MachineDomainRule[]> {
  if (groupId === null) {
    return [];
  }
  const domains = await fetchDomainsOfType(event, type);
  return domains
    .filter(record => (record.groups ?? []).includes(groupId))
    .map(record => ({
      id: record.id ?? 0,
      domain: record.domain ?? '',
      comment: record.comment ?? null,
      enabled: record.enabled ?? true,
    }));
}

function findConflicts(blocked: MachineDomainRule[], allowed: MachineDomainRule[]): string[] {
  const allowedSet = new Set(allowed.map(rule => rule.domain));
  return [...new Set(blocked.map(rule => rule.domain).filter(domain => allowedSet.has(domain)))];
}

export async function getMachineDomainRules(event: H3Event, ip: string): Promise<MachineDomainRulesResponse> {
  const config = getConfig(event);
  if (!config.url) {
    return {
      ...baseResponse(ip),
      configured: false,
      reachable: false,
      error: 'missing-config',
    };
  }
  const response = baseResponse(ip);
  try {
    const groupId = await findMachineGroupId(event, ip);
    const [blocked, allowed] = await Promise.all([
      fetchRulesForGroup(event, groupId, 'block'),
      fetchRulesForGroup(event, groupId, 'allow'),
    ]);
    response.authenticated = true;
    response.blocked = blocked;
    response.allowed = allowed;
    response.conflicts = findConflicts(blocked, allowed);
    return response;
  } catch (err) {
    return errorResponse(ip, err);
  }
}

export async function addMachineRule(
  event: H3Event,
  ip: string,
  type: DomainRuleType,
  domain: string,
): Promise<MachineDomainRulesResponse> {
  const config = getConfig(event);
  if (!config.url) {
    return {
      ...baseResponse(ip),
      configured: false,
      reachable: false,
      error: 'missing-config',
    };
  }
  const response = baseResponse(ip);
  try {
    const normalized = normalizeRuleDomain(domain);
    if (normalized === null) {
      response.error = 'Enter a valid domain';
      return response;
    }
    const groupId = await ensureMachineGroupId(event, ip);
    await addMachineGroupToClient(event, ip, groupId);
    const existing = await findDomainRule(event, type, normalized);
    if (existing) {
      if ((existing.groups ?? []).includes(groupId)) {
        response.error = `"${normalized}" is already in the ${listTypeLabel(type)} for this machine`;
        return response;
      }
      const put = await piholeRequest(event, `${domainsPathFor(type)}/${encodeURIComponent(normalized)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: type === 'block' ? 'deny' : 'allow',
          kind: 'exact',
          groups: [...(existing.groups ?? []), groupId],
          enabled: existing.enabled ?? true,
          comment: existing.comment ?? RULE_COMMENT,
        }),
      });
      const putBody = await put.json().catch(() => null) as PiholeErrorBody | null;
      if (!put.ok) {
        throwForBadResponse(put, putBody);
      }
      return await getMachineDomainRules(event, ip);
    }
    const res = await piholeRequest(event, domainsPathFor(type), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: normalized,
        comment: RULE_COMMENT,
        enabled: true,
        groups: [groupId],
      }),
    });
    const body = await res.json().catch(() => null) as PiholeErrorBody | null;
    if (!res.ok) {
      throwForBadResponse(res, body);
    }
    return await getMachineDomainRules(event, ip);
  } catch (err) {
    if (err instanceof PiholeApiError && (err.key === 'database_error' || /already present/i.test(err.message))) {
      response.error = `"${normalizeRuleDomain(domain) ?? domain}" is already on the ${listTypeLabel(type)} (added globally or by another list)`;
      return response;
    }
    return errorResponse(ip, err);
  }
}

export async function removeMachineRule(
  event: H3Event,
  ip: string,
  type: DomainRuleType,
  domain: string,
): Promise<MachineDomainRulesResponse> {
  const config = getConfig(event);
  if (!config.url) {
    return {
      ...baseResponse(ip),
      configured: false,
      reachable: false,
      error: 'missing-config',
    };
  }
  const response = baseResponse(ip);
  try {
    const normalized = normalizeRuleDomain(domain);
    if (normalized === null) {
      response.error = 'Enter a valid domain';
      return response;
    }
    const groupId = await findMachineGroupId(event, ip);
    if (groupId === null) {
      response.error = `No rules exist for this machine yet`;
      return response;
    }
    // Only touch rules that include this machine's group, never global rules.
    const lookup = await piholeRequest(event, `${domainsPathFor(type)}/${encodeURIComponent(normalized)}`);
    const lookupBody = await lookup.json().catch(() => null) as PiholeErrorBody & { domains?: PiholeDomainRecord[] };
    if (!lookup.ok) {
      throwForBadResponse(lookup, lookupBody);
    }
    const rule = (lookupBody?.domains ?? []).find(record => record.domain === normalized);
    const ruleGroups = rule?.groups ?? [];
    if (!rule || !ruleGroups.includes(groupId)) {
      response.error = `"${normalized}" is not a rule for this machine`;
      return response;
    }
    const remainingGroups = ruleGroups.filter(id => id !== groupId);
    if (remainingGroups.length > 0) {
      const put = await piholeRequest(event, `${domainsPathFor(type)}/${encodeURIComponent(normalized)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: type === 'block' ? 'deny' : 'allow',
          kind: 'exact',
          groups: remainingGroups,
          enabled: rule.enabled ?? true,
          comment: rule.comment ?? RULE_COMMENT,
        }),
      });
      const putBody = await put.json().catch(() => null) as PiholeErrorBody | null;
      if (!put.ok) {
        throwForBadResponse(put, putBody);
      }
    } else {
      const del = await piholeRequest(event, `${domainsPathFor(type)}/${encodeURIComponent(normalized)}`, {
        method: 'DELETE',
      });
      if (del.status === 404) {
        response.error = `"${normalized}" was not found in the ${listTypeLabel(type)}`;
        return response;
      }
      if (!del.ok) {
        const delBody = await del.json().catch(() => null) as PiholeErrorBody | null;
        throwForBadResponse(del, delBody);
      }
    }
    return await getMachineDomainRules(event, ip);
  } catch (err) {
    return errorResponse(ip, err);
  }
}
