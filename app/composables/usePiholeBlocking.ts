import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

export interface MachineBlockingResponse {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  ip: string | null;
  error: string | null;
  mode: 'per-client' | 'global';
  clientBlocked: boolean | null;
  expiresAt: number | null;
  globalBlocking: 'enabled' | 'disabled' | null;
  globalTimerSeconds: number | null;
}

const DEFAULT_REFRESH_MS = 10_000;

export function usePiholeBlocking(ip: Readonly<Ref<string | null>>) {
  const status = ref<MachineBlockingResponse | null>(null);
  const loading = ref(false);
  const actionLoading = ref(false);
  const error = ref<string | null>(null);
  const actionError = ref<string | null>(null);
  const lastUpdated = ref<Date | null>(null);
  const fetchedAt = ref(0);
  const now = ref(Date.now());

  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let tickTimer: ReturnType<typeof setInterval> | null = null;

  const intervalMs = Math.max(2_000, Number(useRuntimeConfig().public.blockingRefreshIntervalMs) || DEFAULT_REFRESH_MS);

  const perClientMode = computed(() => status.value?.mode === 'per-client');

  const machineBlocked = computed<boolean | null>(() => {
    const current = status.value;
    if (!current) {
      return null;
    }
    if (current.globalBlocking === 'disabled') {
      return false;
    }
    if (current.mode === 'per-client') {
      return current.clientBlocked === true;
    }
    return true;
  });

  const paused = computed(() => machineBlocked.value === false);

  const countdownTarget = computed<number | null>(() => {
    const current = status.value;
    if (!current) {
      return null;
    }
    if (current.mode === 'per-client') {
      return current.expiresAt;
    }
    if (current.globalBlocking === 'disabled' && typeof current.globalTimerSeconds === 'number') {
      return fetchedAt.value + current.globalTimerSeconds * 1000;
    }
    return null;
  });

  const remainingMs = computed<number | null>(() => {
    const target = countdownTarget.value;
    if (target === null) {
      return null;
    }
    return Math.max(0, target - now.value);
  });

  const pausedIndefinitely = computed(() => paused.value && countdownTarget.value === null);

  async function refresh() {
    const currentIp = ip.value;
    if (!currentIp || loading.value) {
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await $fetch<MachineBlockingResponse>('/api/pihole/machine/blocking', {
        query: { ip: currentIp },
      });
      status.value = result;
      fetchedAt.value = Date.now();
      now.value = Date.now();
      lastUpdated.value = new Date();
    } catch {
      error.value = 'Unable to load blocking status';
    } finally {
      loading.value = false;
    }
  }

  async function disable(seconds: number) {
    const currentIp = ip.value;
    if (!currentIp || actionLoading.value) {
      return;
    }
    actionLoading.value = true;
    actionError.value = null;
    try {
      const result = await $fetch<MachineBlockingResponse>('/api/pihole/machine/blocking/disable', {
        method: 'POST',
        body: { ip: currentIp, seconds },
      });
      fetchedAt.value = Date.now();
      now.value = Date.now();
      lastUpdated.value = new Date();
      if (result.error) {
        actionError.value = result.error;
      } else {
        status.value = result;
      }
    } catch {
      actionError.value = 'Unable to pause blocking';
    } finally {
      actionLoading.value = false;
    }
  }

  async function enable() {
    const currentIp = ip.value;
    if (!currentIp || actionLoading.value) {
      return;
    }
    actionLoading.value = true;
    actionError.value = null;
    try {
      const result = await $fetch<MachineBlockingResponse>('/api/pihole/machine/blocking/enable', {
        method: 'POST',
        body: { ip: currentIp },
      });
      fetchedAt.value = Date.now();
      now.value = Date.now();
      lastUpdated.value = new Date();
      if (result.error) {
        actionError.value = result.error;
      } else {
        status.value = result;
      }
    } catch {
      actionError.value = 'Unable to resume blocking';
    } finally {
      actionLoading.value = false;
    }
  }

  function startPolling() {
    if (!pollTimer && ip.value) {
      pollTimer = setInterval(() => {
        void refresh();
      }, intervalMs);
    }
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function stopTick() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function startTick() {
    if (tickTimer) {
      return;
    }
    now.value = Date.now();
    tickTimer = setInterval(() => {
      now.value = Date.now();
      if (remainingMs.value === 0) {
        stopTick();
        void refresh();
      }
    }, 1000);
  }

  watch([paused, countdownTarget], ([isPaused, target]) => {
    stopTick();
    if (isPaused && target !== null) {
      startTick();
    }
  });

  watch(ip, () => {
    status.value = null;
    error.value = null;
    actionError.value = null;
    stopTick();
    if (ip.value) {
      void refresh();
      startPolling();
    } else {
      stopPolling();
    }
  });

  function onVisibilityChange() {
    if (document.hidden) {
      stopPolling();
      stopTick();
    } else {
      now.value = Date.now();
      void refresh();
      startPolling();
      if (paused.value && countdownTarget.value !== null) {
        startTick();
      }
    }
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange);
    void refresh();
    startPolling();
  });

  onUnmounted(() => {
    stopPolling();
    stopTick();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });

  return {
    status,
    loading,
    actionLoading,
    error,
    actionError,
    lastUpdated,
    perClientMode,
    machineBlocked,
    paused,
    pausedIndefinitely,
    remainingMs,
    countdownTarget,
    refresh,
    disable,
    enable,
  };
}
