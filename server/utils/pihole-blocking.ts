import type { H3Event } from 'h3';
import type {
  PiholeConfig,
  PiholeErrorBody,
} from './pihole';
import {
  getConfig,
  PiholeApiError,
  piholeRequest,
  throwForBadResponse,
} from './pihole';

export type BlockingMode = 'per-client' | 'global';

export type BlockingAction = 'enable' | 'disable';

export interface MachineBlockingResponse {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  ip: string | null;
  error: string | null;
  mode: BlockingMode;
  clientBlocked: boolean | null;
  expiresAt: number | null;
  globalBlocking: 'enabled' | 'disabled' | null;
  globalTimerSeconds: number | null;
}

interface DisableTimer {
  expiresAt: number;
  timeout: ReturnType<typeof setTimeout>;
}

const DEFAULT_GROUP_ID = 0;
const MIN_DISABLE_SECONDS = 5;
const MAX_DISABLE_SECONDS = 60 * 60 * 24;

const disableTimers = new Map<string, DisableTimer>();

function blockingMode(config: PiholeConfig): BlockingMode {
  return config.perClientBlockingEnabled ? 'per-client' : 'global';
}

function baseResponse(ip: string | null, mode: BlockingMode): MachineBlockingResponse {
  return {
    configured: true,
    reachable: true,
    authenticated: false,
    ip,
    error: null,
    mode,
    clientBlocked: null,
    expiresAt: null,
    globalBlocking: null,
    globalTimerSeconds: null,
  };
}

export function missingIpResponse(): MachineBlockingResponse {
  return {
    ...baseResponse(null, 'per-client'),
    reachable: false,
    error: 'Missing machine IP',
  };
}

function errorResponse(ip: string, mode: BlockingMode, err: unknown): MachineBlockingResponse {
  const response = baseResponse(ip, mode);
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

interface PiholeClientRecord {
  client?: string;
  groups?: number[];
}

async function getClientGroupIds(event: H3Event | undefined, ip: string): Promise<number[]> {
  const res = await piholeRequest(event, `/api/clients/${encodeURIComponent(ip)}`);
  const body = await res.json().catch(() => null) as PiholeErrorBody & { clients?: PiholeClientRecord[] };
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
  const record = (body?.clients ?? []).find(client => client.client === ip);
  return record?.groups ?? [DEFAULT_GROUP_ID];
}

async function putClientGroupIds(event: H3Event | undefined, ip: string, groups: number[]): Promise<void> {
  const res = await piholeRequest(event, `/api/clients/${encodeURIComponent(ip)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groups }),
  });
  const body = await res.json().catch(() => null) as PiholeErrorBody | null;
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
}

async function reenableClient(event: H3Event | undefined, ip: string): Promise<void> {
  const groups = await getClientGroupIds(event, ip);
  if (!groups.includes(DEFAULT_GROUP_ID)) {
    await putClientGroupIds(event, ip, [...groups, DEFAULT_GROUP_ID]);
  }
}

function clearDisableTimer(ip: string): void {
  const timer = disableTimers.get(ip);
  if (timer) {
    clearTimeout(timer.timeout);
    disableTimers.delete(ip);
  }
}

function scheduleDisableTimer(ip: string, seconds: number): void {
  clearDisableTimer(ip);
  const expiresAt = Date.now() + seconds * 1000;
  const timeout = setTimeout(() => {
    // Best-effort automatic re-enable. On failure the expired timer stays in
    // the map so the status endpoint retries re-enabling on the next poll.
    reenableClient(undefined, ip)
      .then(() => clearDisableTimer(ip))
      .catch(() => {});
  }, seconds * 1000);
  disableTimers.set(ip, { expiresAt, timeout });
}

async function setPerClientBlocking(
  event: H3Event,
  ip: string,
  enabled: boolean,
  seconds: number | null,
): Promise<void> {
  if (enabled) {
    clearDisableTimer(ip);
    await reenableClient(event, ip);
    return;
  }
  const groups = await getClientGroupIds(event, ip);
  const nextGroups = groups.filter(group => group !== DEFAULT_GROUP_ID);
  if (nextGroups.length !== groups.length) {
    await putClientGroupIds(event, ip, nextGroups);
  }
  if (seconds !== null) {
    scheduleDisableTimer(ip, seconds);
  }
}

async function setGlobalBlocking(
  event: H3Event,
  enabled: boolean,
  seconds: number | null,
): Promise<void> {
  const res = await piholeRequest(event, '/api/dns/blocking', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(enabled ? { blocking: true } : { blocking: false, timer: seconds }),
  });
  const body = await res.json().catch(() => null) as PiholeErrorBody | null;
  if (!res.ok) {
    throwForBadResponse(res, body);
  }
}

export async function setMachineBlocking(
  event: H3Event,
  ip: string,
  action: BlockingAction,
  seconds: number | null,
): Promise<MachineBlockingResponse> {
  const config = getConfig(event);
  if (!config.url) {
    return {
      ...baseResponse(ip, 'per-client'),
      configured: false,
      reachable: false,
      error: 'missing-config',
    };
  }
  const mode = blockingMode(config);
  try {
    if (mode === 'per-client') {
      await setPerClientBlocking(event, ip, action === 'enable', seconds);
    } else {
      await setGlobalBlocking(event, action === 'enable', seconds);
    }
  } catch (err) {
    return errorResponse(ip, mode, err);
  }
  return await getMachineBlockingStatus(event, ip);
}

export async function getMachineBlockingStatus(event: H3Event, ip: string): Promise<MachineBlockingResponse> {
  const config = getConfig(event);
  if (!config.url) {
    return {
      ...baseResponse(ip, 'per-client'),
      configured: false,
      reachable: false,
      error: 'missing-config',
    };
  }
  const mode = blockingMode(config);
  const response = baseResponse(ip, mode);
  try {
    const res = await piholeRequest(event, '/api/dns/blocking');
    const body = await res.json().catch(() => null) as PiholeErrorBody & { blocking?: string; timer?: number | null };
    if (!res.ok) {
      throwForBadResponse(res, body);
    }
    response.authenticated = true;
    response.globalBlocking = body?.blocking === 'enabled' ? 'enabled' : body?.blocking === 'disabled' ? 'disabled' : null;
    response.globalTimerSeconds = typeof body?.timer === 'number' ? body.timer : null;

    if (mode === 'per-client') {
      const groups = await getClientGroupIds(event, ip);
      response.clientBlocked = groups.includes(DEFAULT_GROUP_ID);
      const timer = disableTimers.get(ip);
      if (!response.clientBlocked) {
        if (timer && timer.expiresAt <= Date.now()) {
          clearDisableTimer(ip);
          try {
            await reenableClient(event, ip);
            response.clientBlocked = true;
          } catch {
            // Pi-hole unreachable: keep reporting the machine as paused.
            response.expiresAt = null;
          }
        } else if (timer) {
          response.expiresAt = timer.expiresAt;
        }
      } else {
        clearDisableTimer(ip);
      }
    }
    return response;
  } catch (err) {
    return errorResponse(ip, mode, err);
  }
}

export function clampDisableSeconds(seconds: number | null | undefined): number {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) {
    return 5 * 60;
  }
  return Math.min(MAX_DISABLE_SECONDS, Math.max(MIN_DISABLE_SECONDS, Math.round(seconds)));
}
