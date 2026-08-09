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

const DEFAULT_REFRESH_MS = 30_000;

export function usePiholeMachineStats(ip: Readonly<Ref<string | null>>) {
  const stats = ref<MachineStatsResponse | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const lastUpdated = ref<Date | null>(null);

  const intervalMs = Math.max(2_000, Number(useRuntimeConfig().public.statsRefreshIntervalMs) || DEFAULT_REFRESH_MS);

  let timer: ReturnType<typeof setInterval> | null = null;

  async function refresh() {
    const currentIp = ip.value;
    if (!currentIp || loading.value) {
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      stats.value = await $fetch<MachineStatsResponse>('/api/pihole/machine/stats', {
        query: { ip: currentIp },
      });
      lastUpdated.value = new Date();
    } catch {
      error.value = 'Unable to load machine stats';
    } finally {
      loading.value = false;
    }
  }

  function startPolling() {
    if (!timer && ip.value) {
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

  watch(ip, () => {
    stats.value = null;
    error.value = null;
    if (ip.value) {
      void refresh();
      startPolling();
    } else {
      stopPolling();
    }
  });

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
    stats,
    loading,
    error,
    lastUpdated,
    refresh,
  };
}
