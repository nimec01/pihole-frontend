import type { H3Event } from 'h3';

interface PiholeConfig {
  url: string;
  token: string;
}

interface PiholeSession {
  sid: string;
  expiresAt: number;
}

interface PiholeErrorBody {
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
  url: string;
  reachable: boolean;
  authenticated: boolean;
  blocking: 'enabled' | 'disabled' | null;
  error: string | null;
}

let session: PiholeSession | null = null;
let loginPromise: Promise<string> | null = null;

const SESSION_EXPIRY_BUFFER_SECONDS = 60;

function getConfig(event: H3Event): PiholeConfig {
  const { pihole } = useRuntimeConfig(event);
  return {
    url: (pihole.url ?? '').replace(/\/+$/, ''),
    token: pihole.token ?? '',
  };
}

function isUnauthorized(res: Response): boolean {
  return res.status === 401;
}

async function login(event: H3Event): Promise<string> {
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

async function getSid(event: H3Event): Promise<string> {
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

export async function piholeRequest(event: H3Event, path: string, options: RequestInit = {}): Promise<Response> {
  const { url } = getConfig(event);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-FTL-SID', await getSid(event));

  let res = await fetch(`${url}${path}`, { ...options, headers });

  if (isUnauthorized(res)) {
    session = null;
    headers.set('X-FTL-SID', await getSid(event));
    res = await fetch(`${url}${path}`, { ...options, headers });
  }

  return res;
}

export async function checkPiholeHealth(event: H3Event): Promise<PiholeHealth> {
  const { url, token } = getConfig(event);

  if (!url || !token) {
    return {
      configured: false,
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
      const message = body?.error?.message ?? `Pi-hole API error (${res.status})`;
      return {
        configured: true,
        url,
        reachable: true,
        authenticated: false,
        blocking: null,
        error: message,
      };
    }
    return {
      configured: true,
      url,
      reachable: true,
      authenticated: true,
      blocking: body?.blocking === 'enabled' ? 'enabled' : body?.blocking === 'disabled' ? 'disabled' : null,
      error: null,
    };
  } catch (err) {
    if (err instanceof PiholeApiError && err.status === 401) {
      return {
        configured: true,
        url,
        reachable: true,
        authenticated: false,
        blocking: null,
        error: 'Authentication failed: invalid Pi-hole token',
      };
    }
    return {
      configured: true,
      url,
      reachable: false,
      authenticated: false,
      blocking: null,
      error: 'Unable to reach Pi-hole',
    };
  }
}
