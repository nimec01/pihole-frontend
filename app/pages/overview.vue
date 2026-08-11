<script setup lang="ts">
import RefreshIcon from '~icons/lucide/refresh-cw';

const { overview, loading, error, lastUpdated, refresh, intervalMs } = usePiholeOverview();

const blockingEnabled = computed(() => overview.value?.blocking === 'enabled');

function formatUptime(seconds: number | null): string {
  if (seconds === null) {
    return '—';
  }
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const secs = total % 60;
  const parts: string[] = [];
  if (days > 0) {
    parts.push(`${days}d`);
  }
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  if (minutes > 0) {
    parts.push(`${minutes}m`);
  }
  parts.push(`${secs}s`);
  return parts.join(' ');
}

const liveIntervalLabel = computed(() => {
  const seconds = Math.max(2, Math.round(intervalMs / 1000));
  return `Auto-refreshes every ${seconds} s while this tab is visible`;
});

function errorTitle(overview: { authenticated: boolean; reachable: boolean }): string {
  if (!overview.authenticated) {
    return 'Authentication failed.';
  }
  return overview.reachable ? 'Pi-hole returned an error.' : 'Pi-hole is unreachable.';
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-3xl font-bold">
          Pi-hole overview
        </h1>
        <p class="mt-1 opacity-70">
          Read-only global status of the Pi-hole instance, for context.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="badge badge-info gap-1" :title="liveIntervalLabel">
          <span class="status status-info" />
          Live
        </span>
        <span v-if="lastUpdated" class="text-sm opacity-60" :title="`Last updated ${lastUpdated.toLocaleTimeString()}`">
          {{ lastUpdated.toLocaleTimeString() }}
        </span>
        <button class="btn btn-ghost btn-sm" :disabled="loading" @click="refresh">
          <RefreshIcon class="size-4" :class="loading && 'animate-spin'" />
          Refresh
        </button>
      </div>
    </header>

    <div v-if="!overview" class="card card-border">
      <div class="card-body">
        <div class="skeleton h-8 w-full" />
        <div class="skeleton h-8 w-2/3" />
      </div>
    </div>

    <template v-else>
      <div v-if="!overview.configured" role="alert" class="alert alert-warning sm:alert-horizontal">
        <span>
          <strong>Pi-hole is not configured yet.</strong>
          <NuxtLink to="/" class="link">Set it up on the home page</NuxtLink>
          to see the overview.
        </span>
      </div>

      <template v-else>
        <div v-if="error" role="alert" class="alert alert-error sm:alert-horizontal">
          <span>
            <strong>Could not load the Pi-hole overview.</strong>
            {{ error }}
          </span>
        </div>

        <div v-else-if="overview.error" role="alert" class="alert sm:alert-horizontal" :class="overview.authenticated ? 'alert-error' : 'alert-warning'">
          <span>
            <strong>{{ errorTitle(overview) }}</strong>
            {{ overview.error }}
          </span>
        </div>

        <template v-else>
          <div class="grid gap-4 lg:grid-cols-2">
            <section class="card card-border">
              <div class="card-body">
                <h2 class="card-title">
                  Blocking
                </h2>
                <div class="flex flex-wrap items-center gap-3">
                  <span class="badge gap-1" :class="blockingEnabled ? 'badge-success' : 'badge-warning'">
                    <span class="status" :class="blockingEnabled ? 'status-success' : 'status-warning'" />
                    {{ blockingEnabled ? 'Enabled' : 'Disabled' }}
                  </span>
                  <span class="text-sm opacity-70">
                    Global state — applies to all machines.
                  </span>
                </div>
              </div>
            </section>

            <section class="card card-border">
              <div class="card-body">
                <h2 class="card-title">
                  Instance
                </h2>
                <dl class="space-y-3">
                  <div class="flex items-center justify-between gap-4">
                    <dt class="opacity-70">
                      Pi-hole version
                    </dt>
                    <dd class="font-mono text-sm">
                      {{ overview.coreVersion ?? '—' }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-4">
                    <dt class="opacity-70">
                      Web version
                    </dt>
                    <dd class="font-mono text-sm">
                      {{ overview.webVersion ?? '—' }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-4">
                    <dt class="opacity-70">
                      API version
                    </dt>
                    <dd class="font-mono text-sm">
                      {{ overview.apiVersion ?? '—' }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-4">
                    <dt class="opacity-70">
                      Uptime
                    </dt>
                    <dd class="font-mono text-sm">
                      {{ formatUptime(overview.uptimeSeconds) }}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>

          <p class="text-xs opacity-60">
            This overview is read-only and shown purely for context. Manage blocking and
            domain rules for your machine on the other pages.
          </p>
        </template>
      </template>
    </template>
  </div>
</template>
