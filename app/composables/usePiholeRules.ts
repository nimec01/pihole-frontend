export type DomainRuleType = 'block' | 'allow';

export interface MachineDomainRule {
  id: number;
  domain: string;
  comment: string | null;
  enabled: boolean;
}

export interface MachineDomainRulesResponse {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  ip: string | null;
  error: string | null;
  blocked: MachineDomainRule[];
  allowed: MachineDomainRule[];
  conflicts: string[];
}

export type DomainRuleState = 'blocked' | 'allowed' | 'conflict' | 'none';

const DEFAULT_REFRESH_MS = 15_000;

export function usePiholeRules(ip: Readonly<Ref<string | null>>) {
  const blocked = ref<MachineDomainRule[]>([]);
  const allowed = ref<MachineDomainRule[]>([]);
  const conflicts = ref<string[]>([]);
  const loading = ref(false);
  const actionLoading = ref(false);
  const error = ref<string | null>(null);
  const actionError = ref<string | null>(null);
  const lastUpdated = ref<Date | null>(null);
  const pending = ref<{ type: DomainRuleType; domain: string } | null>(null);

  const intervalMs = Math.max(2_000, Number(useRuntimeConfig().public.domainRulesRefreshIntervalMs) || DEFAULT_REFRESH_MS);

  let pollTimer: ReturnType<typeof setInterval> | null = null;

  function applyResponse(result: MachineDomainRulesResponse) {
    blocked.value = result.blocked;
    allowed.value = result.allowed;
    conflicts.value = result.conflicts;
    lastUpdated.value = new Date();
  }

  async function refresh() {
    const currentIp = ip.value;
    if (!currentIp || loading.value) {
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await $fetch<MachineDomainRulesResponse>('/api/pihole/machine/domain-rules', {
        query: { ip: currentIp },
      });
      applyResponse(result);
    } catch {
      error.value = 'Unable to load the domain rules';
    } finally {
      loading.value = false;
    }
  }

  async function runAction(info: { type: DomainRuleType; domain: string }, request: () => Promise<MachineDomainRulesResponse>) {
    if (actionLoading.value) {
      return;
    }
    pending.value = info;
    actionLoading.value = true;
    actionError.value = null;
    try {
      const result = await request();
      if (result.error) {
        actionError.value = result.error;
      } else {
        applyResponse(result);
      }
    } catch {
      actionError.value = 'The last action failed';
    } finally {
      actionLoading.value = false;
      pending.value = null;
    }
  }

  function addRule(type: DomainRuleType, domain: string) {
    const currentIp = ip.value;
    if (!currentIp) {
      return;
    }
    const info = { type, domain };
    return runAction(info, () => $fetch<MachineDomainRulesResponse>('/api/pihole/machine/domain-rules', {
      method: 'POST',
      body: { ip: currentIp, type, domain },
    }));
  }

  function removeRule(type: DomainRuleType, domain: string) {
    const currentIp = ip.value;
    if (!currentIp) {
      return;
    }
    const info = { type, domain };
    return runAction(info, () => $fetch<MachineDomainRulesResponse>('/api/pihole/machine/domain-rules', {
      method: 'DELETE',
      query: { ip: currentIp, type, domain },
    }));
  }

  function ruleState(domain: string): DomainRuleState {
    const inBlocked = blocked.value.some(rule => rule.domain === domain);
    const inAllowed = allowed.value.some(rule => rule.domain === domain);
    if (inBlocked && inAllowed) {
      return 'conflict';
    }
    if (inBlocked) {
      return 'blocked';
    }
    if (inAllowed) {
      return 'allowed';
    }
    return 'none';
  }

  function isPending(domain: string, type?: DomainRuleType): boolean {
    if (!pending.value || pending.value.domain !== domain) {
      return false;
    }
    return type === undefined || pending.value.type === type;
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

  watch(ip, () => {
    blocked.value = [];
    allowed.value = [];
    conflicts.value = [];
    error.value = null;
    actionError.value = null;
    pending.value = null;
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
    blocked,
    allowed,
    conflicts,
    loading,
    actionLoading,
    error,
    actionError,
    lastUpdated,
    pending,
    refresh,
    addRule,
    removeRule,
    ruleState,
    isPending,
  };
}
