export type QueryLogStatusFilter = 'all' | 'blocked' | 'allowed';

export interface PiholeQueryEntry {
  id: number;
  time: number;
  type: string;
  domain: string;
  status: string | null;
  blocked: boolean;
  reason: string | null;
  clientIp: string;
  clientName: string | null;
  upstream: string | null;
  replyType: string | null;
}

export interface PiholeQueryLogResponse {
  configured: boolean;
  reachable: boolean;
  ip: string | null;
  error: string | null;
  entries: PiholeQueryEntry[];
  recordsTotal: number;
  recordsFiltered: number;
  recordsRemaining: number;
  hasMore: boolean;
}

const MAX_ENTRIES = 1_000;
const DEFAULT_REFRESH_MS = 5_000;
const SEARCH_DEBOUNCE_MS = 400;

export function usePiholeQueryLog(ip: Readonly<Ref<string | null>>) {
  const entries = ref<PiholeQueryEntry[]>([]);
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = ref<string | null>(null);
  const reachable = ref<boolean | null>(null);
  const recordsTotal = ref(0);
  const recordsFiltered = ref(0);
  const hasMore = ref(false);
  const lastUpdated = ref<Date | null>(null);

  const status = ref<QueryLogStatusFilter>('all');
  const search = ref('');

  const intervalMs = Math.max(2_000, Number(useRuntimeConfig().public.queryLogRefreshIntervalMs) || DEFAULT_REFRESH_MS);

  let timer: ReturnType<typeof setInterval> | null = null;
  let searchDebounce: ReturnType<typeof setTimeout> | null = null;

  function mergeInto(current: PiholeQueryEntry[], incoming: PiholeQueryEntry[]): PiholeQueryEntry[] {
    const seen = new Set<number>();
    const merged = [...current, ...incoming].filter((entry) => {
      if (seen.has(entry.id)) {
        return false;
      }
      seen.add(entry.id);
      return true;
    });
    merged.sort((a, b) => b.id - a.id);
    return merged.slice(0, MAX_ENTRIES);
  }

  async function fetchPage(options: { cursor?: number } = {}): Promise<PiholeQueryLogResponse | null> {
    const currentIp = ip.value;
    if (!currentIp) {
      return null;
    }
    return await $fetch<PiholeQueryLogResponse>('/api/pihole/machine/queries', {
      query: {
        ip: currentIp,
        status: status.value === 'all' ? undefined : status.value,
        search: search.value.trim() || undefined,
        cursor: options.cursor,
      },
    });
  }

  async function refresh() {
    const currentIp = ip.value;
    if (!currentIp || loading.value) {
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await fetchPage();
      if (!result) {
        return;
      }
      reachable.value = result.reachable;
      recordsTotal.value = result.recordsTotal;
      recordsFiltered.value = result.recordsFiltered;
      hasMore.value = result.hasMore;
      entries.value = mergeInto(entries.value, result.entries);
      lastUpdated.value = new Date();
    } catch {
      reachable.value = false;
      error.value = 'Unable to load the query log';
    } finally {
      loading.value = false;
    }
  }

  async function loadMore() {
    if (!hasMore.value || loadingMore.value || loading.value || !ip.value) {
      return;
    }
    const oldestEntry = entries.value.at(-1);
    const oldestId = oldestEntry ? oldestEntry.id : undefined;
    if (oldestId === undefined) {
      return;
    }
    loadingMore.value = true;
    error.value = null;
    try {
      const result = await fetchPage({ cursor: oldestId });
      if (result) {
        reachable.value = result.reachable;
        recordsTotal.value = result.recordsTotal;
        recordsFiltered.value = result.recordsFiltered;
        hasMore.value = result.hasMore;
        entries.value = mergeInto(entries.value, result.entries);
        lastUpdated.value = new Date();
      }
    } catch {
      reachable.value = false;
      error.value = 'Unable to load more queries';
    } finally {
      loadingMore.value = false;
    }
  }

  function resetAndRefresh() {
    entries.value = [];
    hasMore.value = false;
    void refresh();
  }

  watch(ip, () => {
    entries.value = [];
    if (ip.value) {
      void refresh();
    }
  });

  watch(status, () => {
    resetAndRefresh();
  });

  watch(search, () => {
    if (searchDebounce) {
      clearTimeout(searchDebounce);
    }
    searchDebounce = setTimeout(resetAndRefresh, SEARCH_DEBOUNCE_MS);
  });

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

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange);
    void refresh();
    startPolling();
  });

  onUnmounted(() => {
    stopPolling();
    if (searchDebounce) {
      clearTimeout(searchDebounce);
    }
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });

  return {
    entries,
    loading,
    loadingMore,
    error,
    reachable,
    recordsTotal,
    recordsFiltered,
    hasMore,
    lastUpdated,
    status,
    search,
    refresh,
    loadMore,
    refreshIntervalMs: intervalMs,
  };
}
