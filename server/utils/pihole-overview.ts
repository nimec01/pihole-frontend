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

export interface PiholeOverviewResponse {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  error: string | null;
  blocking: 'enabled' | 'disabled' | null;
  coreVersion: string | null;
  webVersion: string | null;
  apiVersion: string | null;
  uptimeSeconds: number | null;
}

interface PiholeVersionComponent {
  version?: string | null;
  branch?: string | null;
  hash?: string | null;
  date?: string | null;
}

interface PiholeVersionResponse {
  version?: {
    core?: { local?: PiholeVersionComponent | null } | null;
    web?: { local?: PiholeVersionComponent | null } | null;
    ftl?: { local?: PiholeVersionComponent | null } | null;
  } | null;
}

interface PiholeFtlResponse {
  ftl?: {
    uptime?: number | null;
  } | null;
}

function baseResponse(): PiholeOverviewResponse {
  return {
    configured: true,
    reachable: true,
    authenticated: false,
    error: null,
    blocking: null,
    coreVersion: null,
    webVersion: null,
    apiVersion: null,
    uptimeSeconds: null,
  };
}

function errorResponse(err: unknown, tokenConfigured: boolean): PiholeOverviewResponse {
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

export async function getPiholeOverview(event: H3Event): Promise<PiholeOverviewResponse> {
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
    const [blockingRes, versionRes, ftlRes] = await Promise.all([
      piholeRequest(event, '/api/dns/blocking'),
      piholeRequest(event, '/api/info/version'),
      piholeRequest(event, '/api/info/ftl'),
    ]);

    const blockingBody = await blockingRes.json().catch(() => null) as PiholeErrorBody & { blocking?: string };
    if (!blockingRes.ok) {
      throwForBadResponse(blockingRes, blockingBody);
    }

    const versionBody = await versionRes.json().catch(() => null) as PiholeErrorBody & PiholeVersionResponse;
    if (!versionRes.ok) {
      throwForBadResponse(versionRes, versionBody);
    }

    const ftlBody = await ftlRes.json().catch(() => null) as PiholeErrorBody & PiholeFtlResponse;
    if (!ftlRes.ok) {
      throwForBadResponse(ftlRes, ftlBody);
    }

    const apiVersion = versionBody.version?.ftl?.local?.version ?? null;
    const uptime = ftlBody.ftl?.uptime;

    return {
      configured: true,
      reachable: true,
      authenticated: true,
      error: null,
      blocking: blockingBody?.blocking === 'enabled'
        ? 'enabled'
        : blockingBody?.blocking === 'disabled'
          ? 'disabled'
          : null,
      coreVersion: versionBody.version?.core?.local?.version ?? null,
      webVersion: versionBody.version?.web?.local?.version ?? null,
      apiVersion,
      uptimeSeconds: typeof uptime === 'number' ? Math.round(uptime / 1000) : null,
    };
  } catch (err) {
    return errorResponse(err, token !== '');
  }
}
