<script setup lang="ts">
import RefreshIcon from '~icons/lucide/refresh-cw';

useHead({ title: 'Dashboard' });

const { selected: machine, detection } = usePiholeMachine();

const ip = computed(() => machine.value?.ip ?? null);
const { stats, loading, error, lastUpdated, refresh } = usePiholeMachineStats(ip);

const machineName = computed(() => {
  const detected = detection.value?.detected;
  if (detected && ip.value && detected.ip === ip.value && detected.name) {
    return detected.name;
  }
  return null;
});

function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
}

const todayTopDomains = computed(() => stats.value?.today?.topDomains.map(item => ({ label: item.domain, count: item.count })) ?? []);
const todayTopBlocked = computed(() => stats.value?.today?.topBlockedDomains.map(item => ({ label: item.domain, count: item.count })) ?? []);
const todayTopClients = computed(() => stats.value?.today?.topClients.map(item => ({ label: item.name ?? item.ip, sublabel: item.ip, count: item.count })) ?? []);
const allTimeTopDomains = computed(() => stats.value?.allTime?.topDomains.map(item => ({ label: item.domain, count: item.count })) ?? []);
const allTimeTopBlocked = computed(() => stats.value?.allTime?.topBlockedDomains.map(item => ({ label: item.domain, count: item.count })) ?? []);
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-3xl font-bold">
          Dashboard
        </h1>
        <p class="mt-1 opacity-70">
          Query stats for <strong>your machine only</strong>.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="machine" class="badge badge-success gap-1">
          <span class="status status-success" />
          {{ machineName ? `${machineName} (${machine.ip})` : machine.ip }}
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

    <div v-if="!machine" role="alert" class="alert alert-warning sm:alert-horizontal">
      <span>
        <strong>No machine identified yet.</strong>
        <NuxtLink to="/overview" class="link">Identify your machine</NuxtLink>
        on the overview page to see its dashboard.
      </span>
    </div>

    <template v-else>
      <div v-if="error" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>Could not load your machine stats.</strong>
          {{ error }}
        </span>
      </div>

      <div v-if="!stats && loading" class="grid gap-4 sm:grid-cols-2">
        <div class="card card-border">
          <div class="card-body space-y-3">
            <div class="skeleton skeleton-text h-4 w-1/3" />
            <div class="skeleton h-10 w-1/2" />
            <div class="skeleton h-4 w-full" />
          </div>
        </div>
        <div class="card card-border">
          <div class="card-body space-y-3">
            <div class="skeleton skeleton-text h-4 w-1/3" />
            <div class="skeleton h-10 w-1/2" />
            <div class="skeleton h-4 w-full" />
          </div>
        </div>
      </div>

      <template v-if="stats">
        <div v-if="!stats.configured" role="alert" class="alert alert-warning sm:alert-horizontal">
          <span>
            <strong>Pi-hole is not configured yet.</strong>
            <NuxtLink to="/overview" class="link">Set it up on the overview page</NuxtLink>
            to see your machine's stats.
          </span>
        </div>

        <div v-else-if="!stats.reachable" role="alert" class="alert alert-error sm:alert-horizontal">
          <span>
            <strong>Pi-hole is unreachable.</strong>
            {{ stats.error }}
          </span>
        </div>

        <template v-else>
          <div class="grid gap-4 lg:grid-cols-2">
            <section class="card card-border">
              <div class="card-body">
                <h2 class="card-title">
                  Today
                </h2>
                <div class="stats stats-vertical w-full sm:stats-horizontal">
                  <div class="stat">
                    <div class="stat-title">
                      Queries
                    </div>
                    <div class="stat-value">
                      {{ formatCount(stats.today?.total ?? 0) }}
                    </div>
                    <div class="stat-desc">
                      Your machine
                    </div>
                  </div>
                  <div class="stat">
                    <div class="stat-title">
                      Blocked
                    </div>
                    <div class="stat-value">
                      {{ formatCount(stats.today?.blocked ?? 0) }}
                    </div>
                  </div>
                  <div class="stat">
                    <div class="stat-title">
                      Blocked %
                    </div>
                    <div class="stat-value">
                      {{ stats.today?.percentBlocked ?? 0 }}%
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section class="card card-border">
              <div class="card-body">
                <h2 class="card-title">
                  All time
                </h2>
                <div class="stats stats-vertical w-full sm:stats-horizontal">
                  <div class="stat">
                    <div class="stat-title">
                      Queries
                    </div>
                    <div class="stat-value">
                      {{ formatCount(stats.allTime?.total ?? 0) }}
                    </div>
                    <div class="stat-desc">
                      Your machine
                    </div>
                  </div>
                  <div class="stat">
                    <div class="stat-title">
                      Blocked
                    </div>
                    <div class="stat-value">
                      {{ formatCount(stats.allTime?.blocked ?? 0) }}
                    </div>
                  </div>
                  <div class="stat">
                    <div class="stat-title">
                      Blocked %
                    </div>
                    <div class="stat-value">
                      {{ stats.allTime?.percentBlocked ?? 0 }}%
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <MachineTopListCard title="Top domains" subtitle="today" :items="todayTopDomains" />
            <MachineTopListCard title="Top blocked domains" subtitle="today" :items="todayTopBlocked" />
            <MachineTopListCard title="Your client" subtitle="today" :items="todayTopClients" empty-label="No queries yet." />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <MachineTopListCard title="Top domains" subtitle="all time" :items="allTimeTopDomains" />
            <MachineTopListCard title="Top blocked domains" subtitle="all time" :items="allTimeTopBlocked" />
          </div>

          <p v-if="stats.today?.approximate || stats.allTime?.approximate" class="text-xs opacity-60">
            Top lists are computed from the most recent queries of this machine.
          </p>
        </template>
      </template>
    </template>
  </div>
</template>
