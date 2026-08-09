import { computed, onMounted, onUnmounted, ref } from 'vue';

export interface PiholeHealth {
  configured: boolean;
  url: string;
  reachable: boolean;
  authenticated: boolean;
  blocking: 'enabled' | 'disabled' | null;
  error: string | null;
}

const DEFAULT_POLL_INTERVAL = 30_000;

const health = ref<PiholeHealth | null>(null);
const loading = ref(false);
const lastUpdated = ref<Date | null>(null);

const isConnected = computed(() => health.value?.reachable === true && health.value?.authenticated === true);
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
    refresh,
  };
}
