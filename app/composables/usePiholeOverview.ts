import { onMounted, onUnmounted, ref } from 'vue';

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

const DEFAULT_REFRESH_MS = 30_000;

export function usePiholeOverview() {
  const overview = ref<PiholeOverviewResponse | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const lastUpdated = ref<Date | null>(null);

  const intervalMs = Math.max(2_000, Number(useRuntimeConfig().public.overviewRefreshIntervalMs) || DEFAULT_REFRESH_MS);

  let timer: ReturnType<typeof setInterval> | null = null;

  async function refresh() {
    if (loading.value) {
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      overview.value = await $fetch<PiholeOverviewResponse>('/api/pihole/overview');
      lastUpdated.value = new Date();
    } catch {
      error.value = 'Unable to load the Pi-hole overview';
    } finally {
      loading.value = false;
    }
  }

  function startPolling() {
    if (!timer) {
      timer = setInterval(() => {
        void refresh();
      }, intervalMs);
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
      void refresh();
      startPolling();
    }
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange);
    void refresh();
    startPolling();
  });

  onUnmounted(() => {
    stopPolling();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });

  return {
    overview,
    loading,
    error,
    lastUpdated,
    refresh,
    intervalMs,
  };
}
