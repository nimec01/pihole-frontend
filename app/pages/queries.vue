<script setup lang="ts">
import RefreshIcon from '~icons/lucide/refresh-cw';
import SearchIcon from '~icons/lucide/search';

const { selected: machine } = usePiholeMachine();

const ip = computed(() => machine.value?.ip ?? null);
const {
  entries,
  loading,
  loadingMore,
  error,
  reachable,
  recordsFiltered,
  hasMore,
  lastUpdated,
  status,
  search,
  refresh,
  loadMore,
  refreshIntervalMs,
} = usePiholeQueryLog(ip);

const liveIntervalLabel = computed(() => {
  const seconds = Math.max(2, Math.round(refreshIntervalMs / 1000));
  return `Auto-refreshes every ${seconds} s while this tab is visible`;
});

function formatTime(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString()
    : `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
}

function entryDetails(entry: { blocked: boolean; reason: string | null; upstream: string | null }): string {
  const parts: string[] = [];
  if (entry.reason) {
    parts.push(entry.reason);
  } else if (entry.blocked) {
    parts.push('Blocked');
  } else {
    parts.push('Allowed');
  }
  if (entry.upstream) {
    parts.push(entry.upstream);
  }
  return parts.join(' \u2014 ');
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-3xl font-bold">
          Live query log
        </h1>
        <p class="mt-1 opacity-70">
          Realtime queries from <strong>your machine only</strong>.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="machine" class="badge badge-success gap-1">
          <span class="status status-success" />
          {{ machine.ip }}
        </span>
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

    <div v-if="!machine" role="alert" class="alert alert-warning sm:alert-horizontal">
      <span>
        <strong>No machine identified yet.</strong>
        <NuxtLink to="/" class="link">Identify your machine</NuxtLink>
        on the home page to see its query log.
      </span>
    </div>

    <template v-else>
      <div v-if="error" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>Could not load the query log.</strong>
          {{ error }}
        </span>
      </div>

      <div v-else-if="reachable === false" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>Pi-hole is unreachable.</strong>
          Showing cached data from the last successful refresh.
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select v-model="status" class="select select-sm">
          <option value="all">
            All queries
          </option>
          <option value="blocked">
            Blocked
          </option>
          <option value="allowed">
            Allowed
          </option>
        </select>
        <label class="input input-sm flex items-center gap-2">
          <SearchIcon class="size-4 shrink-0 opacity-50" />
          <input v-model="search" type="search" placeholder="Search by domain" class="grow">
        </label>
        <span v-if="recordsFiltered" class="text-sm opacity-60">
          {{ recordsFiltered }} matching query{{ recordsFiltered === 1 ? '' : 's' }}
        </span>
      </div>

      <section class="card card-border">
        <div class="card-body">
          <div v-if="loading && !entries.length" class="space-y-3">
            <div class="skeleton skeleton-text h-4 w-1/4" />
            <div class="skeleton h-10 w-full" />
            <div class="skeleton h-10 w-full" />
          </div>

          <template v-else>
            <div v-if="!entries.length" class="py-6 text-center text-sm opacity-60">
              No queries from your machine match these filters yet.
            </div>

            <div v-else class="overflow-x-auto">
              <table class="table table-sm">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Type</th>
                    <th>Domain</th>
                    <th>Details</th>
                    <th class="text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="entry in entries" :key="entry.id">
                    <td class="whitespace-nowrap text-sm">
                      {{ formatTime(entry.time) }}
                    </td>
                    <td>
                      <span
                        class="badge badge-sm"
                        :class="entry.blocked ? 'badge-error' : 'badge-success'"
                        :title="entry.status ?? ''"
                      >
                        {{ entry.blocked ? 'Blocked' : 'Allowed' }}
                      </span>
                    </td>
                    <td>
                      <span class="badge badge-sm badge-ghost">{{ entry.type }}</span>
                    </td>
                    <td class="max-w-64 font-mono text-sm">
                      <span class="block truncate">{{ entry.domain }}</span>
                    </td>
                    <td class="text-sm opacity-70">
                      {{ entryDetails(entry) }}
                    </td>
                    <td>
                      <div class="flex justify-end gap-1">
                        <div class="tooltip tooltip-top" data-tip="Per-machine block rules arrive in a later update">
                          <button class="btn btn-xs" disabled>
                            Block
                          </button>
                        </div>
                        <div class="tooltip tooltip-top" data-tip="Per-machine allow rules arrive in a later update">
                          <button class="btn btn-xs" disabled>
                            Allow
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-if="hasMore" class="card-actions justify-center pt-2">
              <button class="btn" :disabled="loadingMore" @click="loadMore">
                <RefreshIcon v-if="loadingMore" class="size-4 animate-spin" />
                Load older queries
              </button>
            </div>
          </template>
        </div>
      </section>
    </template>
  </div>
</template>
