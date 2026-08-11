<script setup lang="ts">
import CheckIcon from '~icons/lucide/check';
import ClockIcon from '~icons/lucide/clock';
import PlayIcon from '~icons/lucide/play';
import RefreshIcon from '~icons/lucide/refresh-cw';
import ShieldCheckIcon from '~icons/lucide/shield-check';
import ShieldOffIcon from '~icons/lucide/shield-off';
import TriangleAlertIcon from '~icons/lucide/triangle-alert';

const { selected: machine } = usePiholeMachine();

const ip = computed(() => machine.value?.ip ?? null);
const {
  status,
  loading,
  actionLoading,
  error,
  actionError,
  lastUpdated,
  perClientMode,
  machineBlocked,
  pausedIndefinitely,
  remainingMs,
  countdownTarget,
  refresh,
  disable,
  enable,
} = usePiholeBlocking(ip);

const pausePresets = [
  { label: '10s', seconds: 10 },
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '1h', seconds: 3600 },
];
const extendPresets = [
  { label: '+1m', seconds: 60 },
  { label: '+5m', seconds: 300 },
  { label: '+1h', seconds: 3600 },
];

const customMinutes = ref('');
const customError = ref<string | null>(null);

const customSeconds = computed<number | null>(() => {
  const raw = customMinutes.value.trim();
  if (!raw) {
    return null;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 1440) {
    return null;
  }
  return value * 60;
});

const globalOff = computed(() => status.value?.globalBlocking === 'disabled');

const countdownParts = computed<{ hours: number; minutes: number; seconds: number } | null>(() => {
  if (remainingMs.value === null) {
    return null;
  }
  const total = Math.floor(remainingMs.value / 1000);
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
});

const countdownAriaLabel = computed(() => {
  const parts = countdownParts.value;
  if (!parts) {
    return '';
  }
  const hours = parts.hours > 0 ? `${parts.hours} hours, ` : '';
  return `Paused for ${hours}${parts.minutes} minutes, ${parts.seconds} seconds`;
});

const resumeAt = computed<Date | null>(() => {
  if (countdownTarget.value === null) {
    return null;
  }
  return new Date(countdownTarget.value);
});

const resumeTime = computed(() => resumeAt.value?.toLocaleTimeString() ?? null);
const resumeTimeIso = computed(() => resumeAt.value?.toISOString() ?? undefined);

const confirmDialog = ref<HTMLDialogElement | null>(null);
const pendingPauseSeconds = ref<number | null>(null);
const confirmChecked = ref(false);
const pendingPauseLabel = computed(() => {
  const seconds = pendingPauseSeconds.value;
  if (seconds === null) {
    return '';
  }
  const total = Math.round(seconds / 60);
  return `${total} minute${total === 1 ? '' : 's'}`;
});

function requestPause(seconds: number) {
  if (perClientMode.value) {
    void disable(seconds);
    return;
  }
  pendingPauseSeconds.value = seconds;
  confirmChecked.value = false;
  confirmDialog.value?.showModal();
}

function confirmGlobalPause() {
  if (!confirmChecked.value || pendingPauseSeconds.value === null) {
    return;
  }
  void disable(pendingPauseSeconds.value);
  confirmDialog.value?.close();
}

function applyCustomPause() {
  if (customSeconds.value === null) {
    customError.value = 'Enter whole minutes between 1 and 1440.';
    return;
  }
  customError.value = null;
  requestPause(customSeconds.value);
  customMinutes.value = '';
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="!machine" role="alert" class="alert alert-warning sm:alert-horizontal">
      <span>
        <strong>No machine identified yet.</strong>
        <NuxtLink to="/overview" class="link">Identify your machine</NuxtLink>
        on the overview page to control its blocking.
      </span>
    </div>

    <template v-else>
      <div v-if="error" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>Could not load the blocking status.</strong>
          {{ error }}
        </span>
      </div>

      <div v-if="!status && loading" class="card card-border">
        <div class="card-body space-y-3">
          <div class="skeleton skeleton-text h-4 w-1/3" />
          <div class="skeleton h-12 w-full" />
          <div class="skeleton h-8 w-2/3" />
        </div>
      </div>

      <template v-else-if="status">
        <div v-if="!status.configured" role="alert" class="alert alert-warning sm:alert-horizontal">
          <span>
            <strong>Pi-hole is not configured yet.</strong>
            <NuxtLink to="/overview" class="link">Set it up on the overview page</NuxtLink>
            to control blocking.
          </span>
        </div>
        <div v-else-if="!status.reachable" role="alert" class="alert alert-error sm:alert-horizontal">
          <span>
            <strong>Pi-hole is unreachable.</strong>
            {{ status.error }}
          </span>
        </div>
        <div v-else-if="status.error" role="alert" class="alert alert-error sm:alert-horizontal">
          <span>
            <strong>Blocking control is unavailable.</strong>
            {{ status.error }}
          </span>
        </div>

        <template v-else>
          <div v-if="actionError" role="alert" class="alert alert-error sm:alert-horizontal">
            <span>
              <strong>The last action failed.</strong>
              {{ actionError }}
            </span>
          </div>

          <div v-if="globalOff" role="alert" class="alert alert-warning sm:alert-horizontal">
            <TriangleAlertIcon class="size-5 shrink-0" />
            <span>
              <strong>Global blocking is disabled on this Pi-hole.</strong>
              No machine is currently blocked. Per-machine controls below only manage
              which group <code>{{ ip }}</code> belongs to and take effect once global
              blocking is re-enabled.
            </span>
          </div>

          <div v-if="!perClientMode && !globalOff" role="alert" class="alert alert-warning sm:alert-horizontal">
            <TriangleAlertIcon class="size-5 shrink-0" />
            <span>
              <strong>Per-machine control is not enabled on this instance.</strong>
              Pausing blocking here affects <strong>all machines</strong> using this
              Pi-hole and requires explicit confirmation.
            </span>
          </div>

          <section class="card card-border">
            <div class="card-body">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="card-title">
                  Blocking control
                </h2>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="badge badge-success gap-1">
                    <span class="status status-success" />
                    {{ ip }}
                  </span>
                  <span v-if="lastUpdated" class="text-sm opacity-60" :title="`Last checked ${lastUpdated.toLocaleTimeString()}`">
                    {{ lastUpdated.toLocaleTimeString() }}
                  </span>
                  <button class="btn btn-ghost btn-sm" aria-label="Refresh blocking status" title="Refresh blocking status" :disabled="loading" @click="refresh">
                    <RefreshIcon class="size-4" :class="loading && 'animate-spin'" />
                  </button>
                </div>
              </div>

              <div v-if="machineBlocked" class="space-y-4">
                <div class="flex flex-wrap items-center gap-3">
                  <span class="badge badge-success gap-1">
                    <ShieldCheckIcon class="size-4" />
                    Blocking is active for your machine
                  </span>
                </div>

                <div>
                  <p class="mb-2 text-sm opacity-70">
                    Pause blocking for <code>{{ ip }}</code> for:
                  </p>
                  <div class="flex flex-wrap items-center gap-2">
                    <div class="join">
                      <button
                        v-for="preset in pausePresets"
                        :key="preset.seconds"
                        class="btn btn-sm join-item"
                        :disabled="actionLoading"
                        @click="requestPause(preset.seconds)"
                      >
                        {{ preset.label }}
                      </button>
                    </div>
                    <label class="input input-sm flex items-center gap-1">
                      <input v-model="customMinutes" type="number" min="1" max="1440" placeholder="Custom min" class="w-24 grow">
                    </label>
                    <button class="btn btn-sm" :disabled="actionLoading" @click="applyCustomPause">
                      Pause
                    </button>
                  </div>
                  <p v-if="customError" class="label text-error">
                    {{ customError }}
                  </p>
                  <p v-else class="label">
                    {{ perClientMode ? 'Other machines are not affected.' : 'This affects all machines.' }}
                  </p>
                </div>
              </div>

              <div v-else class="space-y-4">
                <div role="alert" class="alert alert-success sm:alert-horizontal">
                  <ShieldOffIcon class="size-5 shrink-0" />
                  <div class="flex w-full flex-wrap items-center justify-between gap-3">
                    <div class="min-w-0">
                      <strong class="block">
                        {{ perClientMode ? 'Blocking is paused for your machine' : 'Blocking is disabled for all machines' }}
                      </strong>
                      <template v-if="pausedIndefinitely">
                        <span class="text-sm opacity-70">
                          Paused until you resume it.
                        </span>
                      </template>
                      <template v-else>
                        <span class="font-mono text-3xl tabular-nums" aria-live="polite" :aria-label="countdownAriaLabel">
                          <template v-if="countdownParts && countdownParts.hours > 0">
                            <span>{{ countdownParts.hours }}</span>
                            <span class="text-base opacity-70">h</span>
                            <span class="mx-1 opacity-70">:</span>
                          </template>
                          <span>{{ String(countdownParts?.minutes ?? 0).padStart(2, '0') }}</span>
                          <span class="text-base opacity-70">m</span>
                          <span class="mx-1 opacity-70">:</span>
                          <span>{{ String(countdownParts?.seconds ?? 0).padStart(2, '0') }}</span>
                          <span class="text-base opacity-70">s</span>
                        </span>
                        <span class="text-sm opacity-70">
                          remaining
                        </span>
                        <span v-if="resumeTime" class="block text-sm opacity-70">
                          Blocking resumes at <time :datetime="resumeTimeIso">{{ resumeTime }}</time>
                        </span>
                      </template>
                    </div>
                    <button class="btn" :disabled="actionLoading" @click="enable">
                      <PlayIcon class="size-4" />
                      {{ perClientMode ? 'Resume for this machine' : 'Resume all machines' }}
                    </button>
                  </div>
                </div>

                <div v-if="perClientMode">
                  <p class="mb-2 text-sm opacity-70">
                    Keep it paused for longer:
                  </p>
                  <div class="flex flex-wrap items-center gap-2">
                    <div class="join">
                      <button
                        v-for="preset in extendPresets"
                        :key="preset.seconds"
                        class="btn btn-sm join-item"
                        :disabled="actionLoading"
                        @click="requestPause(preset.seconds)"
                      >
                        {{ preset.label }}
                      </button>
                    </div>
                    <label class="input input-sm flex items-center gap-1">
                      <input v-model="customMinutes" type="number" min="1" max="1440" placeholder="Custom min" class="w-24 grow">
                    </label>
                    <button class="btn btn-sm" :disabled="actionLoading" @click="applyCustomPause">
                      Extend
                    </button>
                  </div>
                  <p v-if="customError" class="label text-error">
                    {{ customError }}
                  </p>
                  <p v-else class="label">
                    Extending restarts the countdown from now.
                  </p>
                </div>
              </div>

              <p class="flex items-center gap-1 text-sm opacity-60">
                <ClockIcon class="size-4" />
                Status auto-refreshes every 10 s while this tab is visible.
              </p>
            </div>
          </section>
        </template>
      </template>

      <dialog ref="confirmDialog" class="modal">
        <div class="modal-box">
          <h3 class="text-lg font-bold">
            Pause blocking on all machines?
          </h3>
          <p class="py-3">
            Per-machine control is not enabled on this instance. Pausing will disable ad
            blocking for <strong>every machine</strong> using this Pi-hole for
            <strong>{{ pendingPauseLabel }}</strong>.
          </p>
          <label class="flex cursor-pointer items-start gap-2">
            <input v-model="confirmChecked" type="checkbox" class="checkbox checkbox-sm mt-0.5">
            <span class="text-sm opacity-80">
              I understand this affects all machines, not just <code>{{ ip }}</code>.
            </span>
          </label>
          <div class="modal-action">
            <form method="dialog">
              <button class="btn">
                Cancel
              </button>
            </form>
            <button class="btn btn-error" :disabled="!confirmChecked || actionLoading" @click="confirmGlobalPause">
              <CheckIcon class="size-4" />
              Pause all machines
            </button>
          </div>
        </div>
        <form method="dialog" class="modal-backdrop">
          <button>
            close
          </button>
        </form>
      </dialog>
    </template>
  </div>
</template>
