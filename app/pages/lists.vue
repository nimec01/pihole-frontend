<script setup lang="ts">
import BanIcon from '~icons/lucide/ban';
import ListTreeIcon from '~icons/lucide/list-tree';
import RefreshIcon from '~icons/lucide/refresh-cw';
import ShieldCheckIcon from '~icons/lucide/shield-check';
import TriangleAlertIcon from '~icons/lucide/triangle-alert';

useHead({ title: 'Global blocklists' });

const {
  data,
  loading,
  error,
  lastUpdated,
  refresh,
  intervalMs,
} = usePiholeGlobalLists();

const lists = computed(() => data.value?.lists ?? []);
const blocked = computed(() => data.value?.blocked ?? []);
const allowed = computed(() => data.value?.allowed ?? []);
const conflicts = computed(() => data.value?.conflicts ?? []);

const enabledLists = computed(() => lists.value.filter(list => list.enabled).length);
const disabledLists = computed(() => lists.value.length - enabledLists.value);
const processedLists = computed(() => lists.value.filter(list => list.domainCount !== null).length);
const domainTotal = computed(() => lists.value.reduce((sum, list) => sum + (list.domainCount ?? 0), 0));

const liveIntervalLabel = computed(() => {
  const seconds = Math.max(2, Math.round(intervalMs / 1000));
  return `Auto-refreshes every ${seconds} s while this tab is visible`;
});

function formatCount(value: number | null): string {
  return value === null ? '—' : new Intl.NumberFormat().format(value);
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-3xl font-bold">
          Global blocklists
        </h1>
        <p class="mt-1 opacity-70">
          Read-only view of Pi-hole's blocklists and domain rules, applying to
          <strong>all machines</strong>.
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

    <div v-if="error" role="alert" class="alert alert-error sm:alert-horizontal">
      <span>
        <strong>Could not load the global blocklists.</strong>
        {{ error }}
      </span>
    </div>

    <div v-if="!data" class="grid gap-4 lg:grid-cols-2">
      <div class="card card-border">
        <div class="card-body space-y-3">
          <div class="skeleton skeleton-text h-4 w-1/3" />
          <div class="skeleton h-10 w-full" />
          <div class="skeleton h-10 w-full" />
        </div>
      </div>
      <div class="card card-border">
        <div class="card-body space-y-3">
          <div class="skeleton skeleton-text h-4 w-1/3" />
          <div class="skeleton h-10 w-full" />
          <div class="skeleton h-10 w-full" />
        </div>
      </div>
    </div>

    <template v-else>
      <div v-if="!data.configured" role="alert" class="alert alert-warning sm:alert-horizontal">
        <span>
          <strong>Pi-hole is not configured yet.</strong>
          <NuxtLink to="/overview" class="link">Set it up on the overview page</NuxtLink>
          to see the global blocklists.
        </span>
      </div>

      <div
        v-else-if="data.error"
        role="alert"
        class="alert sm:alert-horizontal"
        :class="data.authenticated ? 'alert-error' : 'alert-warning'"
      >
        <span>
          <strong>{{ data.authenticated ? 'Pi-hole returned an error.' : 'Authentication failed.' }}</strong>
          {{ data.error }}
        </span>
      </div>

      <div v-else-if="!data.reachable" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>Pi-hole is unreachable.</strong>
          Showing data from the last successful refresh.
        </span>
      </div>

      <template v-else>
        <div v-if="conflicts.length" role="alert" class="alert alert-warning sm:alert-horizontal">
          <TriangleAlertIcon class="size-5 shrink-0" />
          <span>
            <strong>Conflicting rules detected.</strong>
            These domains are present in both the global blocklist and allowlist:
            <span class="font-mono">{{ conflicts.join(', ') }}</span>
          </span>
        </div>

        <div class="stats stats-vertical w-full sm:stats-horizontal">
          <div class="stat">
            <div class="stat-title">
              Blocklists
            </div>
            <div class="stat-value">
              {{ formatCount(lists.length) }}
            </div>
            <div class="stat-desc">
              {{ enabledLists }} enabled, {{ disabledLists }} disabled
            </div>
          </div>
          <div class="stat">
            <div class="stat-title">
              Domains on blocklists
            </div>
            <div class="stat-value">
              {{ formatCount(domainTotal) }}
            </div>
            <div class="stat-desc">
              across {{ processedLists }} processed list{{ processedLists === 1 ? '' : 's' }}
            </div>
          </div>
          <div class="stat">
            <div class="stat-title">
              Blocked domains
            </div>
            <div class="stat-value">
              {{ formatCount(blocked.length) }}
            </div>
            <div class="stat-desc">
              global deny-list rules
            </div>
          </div>
          <div class="stat">
            <div class="stat-title">
              Allowed domains
            </div>
            <div class="stat-value">
              {{ formatCount(allowed.length) }}
            </div>
            <div class="stat-desc">
              global allow-list rules
            </div>
          </div>
        </div>

        <section class="card card-border">
          <div class="card-body">
            <h2 class="card-title flex items-center gap-2">
              <ListTreeIcon class="size-5 opacity-70" />
              Blocklists
              <span class="badge badge-ghost badge-sm">{{ lists.length }}</span>
            </h2>
            <div v-if="!lists.length" class="py-6 text-center text-sm opacity-60">
              No blocklists configured yet.
            </div>
            <div v-else class="overflow-x-auto">
              <table class="table table-sm">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Address</th>
                    <th class="text-right">
                      Domains
                    </th>
                    <th>Comment</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="list in lists" :key="list.id">
                    <td>
                      <span
                        class="badge badge-sm"
                        :class="list.enabled ? 'badge-success' : 'badge-ghost'"
                        :title="list.status ?? undefined"
                      >
                        {{ list.enabled ? 'Enabled' : 'Disabled' }}
                      </span>
                    </td>
                    <td class="max-w-80">
                      <span class="block truncate font-mono text-sm" :title="list.address">
                        {{ list.address }}
                      </span>
                    </td>
                    <td class="whitespace-nowrap text-right text-sm">
                      {{ formatCount(list.domainCount) }}
                    </td>
                    <td class="max-w-48 text-sm opacity-70">
                      <span class="block truncate" :title="list.comment ?? ''">
                        {{ list.comment || '—' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="processedLists < lists.length" class="label">
              Domain counts are only available for lists already processed by gravity.
            </p>
          </div>
        </section>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="card card-border">
            <div class="card-body">
              <h2 class="card-title flex items-center gap-2">
                <BanIcon class="size-5 text-error" />
                Blocked domains
                <span class="badge badge-ghost badge-sm">{{ blocked.length }}</span>
              </h2>
              <ul v-if="blocked.length" class="divide-y divide-base-200">
                <li v-for="rule in blocked" :key="rule.id" class="flex items-center justify-between gap-2 py-2">
                  <div class="min-w-0">
                    <span class="block truncate font-mono text-sm">{{ rule.domain }}</span>
                    <span v-if="rule.comment" class="block truncate text-xs opacity-60">{{ rule.comment }}</span>
                  </div>
                  <span v-if="!rule.enabled" class="badge badge-ghost badge-sm">
                    Disabled
                  </span>
                </li>
              </ul>
              <div v-else class="py-6 text-center text-sm opacity-60">
                No global blocked domains yet.
              </div>
            </div>
          </section>

          <section class="card card-border">
            <div class="card-body">
              <h2 class="card-title flex items-center gap-2">
                <ShieldCheckIcon class="size-5 text-success" />
                Allowed domains
                <span class="badge badge-ghost badge-sm">{{ allowed.length }}</span>
              </h2>
              <ul v-if="allowed.length" class="divide-y divide-base-200">
                <li v-for="rule in allowed" :key="rule.id" class="flex items-center justify-between gap-2 py-2">
                  <div class="min-w-0">
                    <span class="block truncate font-mono text-sm">{{ rule.domain }}</span>
                    <span v-if="rule.comment" class="block truncate text-xs opacity-60">{{ rule.comment }}</span>
                  </div>
                  <span v-if="!rule.enabled" class="badge badge-ghost badge-sm">
                    Disabled
                  </span>
                </li>
              </ul>
              <div v-else class="py-6 text-center text-sm opacity-60">
                No global allowed domains yet.
              </div>
            </div>
          </section>
        </div>

        <p class="text-xs opacity-60">
          This page is read-only and applies to all machines. Manage block and allow rules
          for your machine only on the
          <NuxtLink to="/domains" class="link">
            Domain rules
          </NuxtLink>
          page.
        </p>
      </template>
    </template>
  </div>
</template>
