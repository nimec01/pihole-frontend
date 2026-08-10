import { computed, onMounted, ref } from 'vue';

export interface MachineIpInfo {
  ip: string;
  known: boolean;
  name: string | null;
  hwaddr: string | null;
}

export interface MachineIpResponse {
  configured: boolean;
  reachable: boolean;
  manualEnabled: boolean;
  detected: MachineIpInfo | null;
  error: string | null;
}

export interface MachineSelection {
  ip: string;
  source: 'auto' | 'manual';
  updatedAt: number;
}

const STORAGE_KEY = 'pihole-frontend:machine-ip';

const detection = ref<MachineIpResponse | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const selected = ref<MachineSelection | null>(null);

const manualEnabled = computed(() => detection.value?.manualEnabled ?? false);

function loadSelection(): MachineSelection | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as MachineSelection;
    if (typeof parsed?.ip === 'string' && parsed.ip) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage
  }
  return null;
}

function persistSelection(selection: MachineSelection) {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Ignore storage failures
  }
}

export function isValidIpv4(ip: string): boolean {
  const octet = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
  return new RegExp(`^${octet}(?:\\.${octet}){3}$`).test(ip);
}

function selectIp(ip: string, source: 'auto' | 'manual') {
  if (source === 'manual' && !manualEnabled.value) {
    return;
  }
  selected.value = { ip, source, updatedAt: Date.now() };
  persistSelection(selected.value);
}

async function refresh() {
  if (loading.value) {
    return;
  }
  loading.value = true;
  error.value = null;
  try {
    const result = await $fetch<MachineIpResponse>('/api/pihole/machine/ip');
    detection.value = result;
    if (!selected.value && result.detected) {
      selectIp(result.detected.ip, 'auto');
    }
  } catch {
    detection.value = null;
    error.value = 'Unable to detect the machine IP';
  } finally {
    loading.value = false;
  }
}

export function usePiholeMachine() {
  onMounted(() => {
    selected.value ??= loadSelection();
    void refresh();
  });

  return {
    detection,
    loading,
    error,
    selected,
    manualEnabled,
    selectIp,
    refresh,
    isValidIpv4,
  };
}
