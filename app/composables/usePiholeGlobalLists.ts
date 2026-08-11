import { onMounted, onUnmounted, ref } from 'vue';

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

const DEFAULT_REFRESH_MS = 30_000;

export function usePiholeGlobalLists() {
  const data = ref<GlobalListsResponse | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const lastUpdated = ref<Date | null>(null);

  const intervalMs = Math.max(2_000, Number(useRuntimeConfig().public.globalListsRefreshIntervalMs) || DEFAULT_REFRESH_MS);

  let timer: ReturnType<typeof setInterval> | null = null;

  async function refresh() {
    if (loading.value) {
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      data.value = await $fetch<GlobalListsResponse>('/api/pihole/global/lists');
      lastUpdated.value = new Date();
    } catch {
      error.value = 'Unable to load the global blocklists';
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
    data,
    loading,
    error,
    lastUpdated,
    refresh,
    intervalMs,
  };
}
