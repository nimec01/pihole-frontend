import { computed, onMounted, onUnmounted, ref } from 'vue';

export interface PiholeHealth {
  configured: boolean;
  tokenConfigured: boolean;
  url: string;
  reachable: boolean;
  authenticated: boolean;
  blocking: 'enabled' | 'disabled' | null;
  error: string | null;
}

export type PiholeAuthStatus
  = | 'not-configured'
    | 'unavailable'
    | 'authenticated'
    | 'unauthenticated'
    | 'auth-failed'
    | 'auth-required';

const DEFAULT_POLL_INTERVAL = 30_000;

const health = ref<PiholeHealth | null>(null);
const loading = ref(false);
const lastUpdated = ref<Date | null>(null);

const isConnected = computed(() => health.value?.reachable === true && health.value?.error === null);

const authStatus = computed<PiholeAuthStatus>(() => {
  const h = health.value;
  if (!h?.configured) {
    return 'not-configured';
  }
  if (!h.reachable) {
    return 'unavailable';
  }
  if (h.authenticated) {
    return 'authenticated';
  }
  if (h.tokenConfigured) {
    return 'auth-failed';
  }
  return h.error ? 'auth-required' : 'unauthenticated';
});

const AUTH_STATUS_LABEL: Record<PiholeAuthStatus, string> = {
  'not-configured': 'Not configured',
  'unavailable': 'Unavailable',
  'authenticated': 'Authenticated',
  'unauthenticated': 'Unauthenticated',
  'auth-failed': 'Auth failed',
  'auth-required': 'Auth required',
};

const authLabel = computed(() => AUTH_STATUS_LABEL[authStatus.value]);
const blockingEnabled = computed(() => health.value?.blocking === 'enabled');

const pollInterval = DEFAULT_POLL_INTERVAL;
let timer: ReturnType<typeof setInterval> | null = null;
let subscriberCount = 0;

async function refresh() {
  if (loading.value) {
    return;
  }
  loading.value = true;
  try {
    health.value = await $fetch<PiholeHealth>('/api/pihole/health');
    lastUpdated.value = new Date();
  } catch {
    health.value = {
      configured: false,
      tokenConfigured: false,
      url: '',
      reachable: false,
      authenticated: false,
      blocking: null,
      error: 'local-api-unreachable',
    };
  } finally {
    loading.value = false;
  }
}

function startPolling() {
  if (!timer) {
    timer = setInterval(refresh, pollInterval);
  }
}

function stopPolling() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function onVisibilityChange() {
  if (document.hidden) {
    stopPolling();
  } else {
    refresh();
    startPolling();
  }
}

export function usePiholeHealth() {
  subscriberCount += 1;

  onMounted(() => {
    refresh();
    startPolling();
    document.addEventListener('visibilitychange', onVisibilityChange);
  });

  onUnmounted(() => {
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0) {
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  });

  return {
    health,
    loading,
    lastUpdated,
    isConnected,
    blockingEnabled,
    authStatus,
    authLabel,
    refresh,
  };
}
