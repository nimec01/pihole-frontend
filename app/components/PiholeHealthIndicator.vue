<script setup lang="ts">
import RefreshIcon from '~icons/lucide/refresh-cw';

const { health, loading, refresh, lastUpdated, isConnected, blockingEnabled, authStatus } = usePiholeHealth();
</script>

<template>
  <div class="flex flex-wrap items-center justify-end gap-2">
    <template v-if="!health">
      <span class="loading loading-spinner loading-sm" />
    </template>
    <template v-else-if="!health.configured">
      <div
        class="badge badge-warning gap-1"
        title="Pi-hole URL is not configured. See the setup guide on the overview page."
      >
        <span class="status status-warning" />
        Setup required
      </div>
    </template>
    <template v-else>
      <div
        class="badge gap-1"
        :class="{
          'badge-success': isConnected,
          'badge-warning': authStatus === 'auth-required',
          'badge-error': !isConnected && authStatus !== 'auth-required',
        }"
        :title="health.error ?? undefined"
      >
        <span
          class="status"
          :class="{
            'status-success': isConnected,
            'status-warning': authStatus === 'auth-required',
            'status-error': !isConnected && authStatus !== 'auth-required',
          }"
        />
        {{
          isConnected
            ? 'Connected'
            : authStatus === 'auth-required'
              ? 'Auth required'
              : health.reachable
                ? 'Auth failed'
                : 'Unreachable'
        }}
      </div>
      <div
        v-if="health.blocking !== null"
        class="badge gap-1"
        :class="blockingEnabled ? 'badge-success' : 'badge-warning'"
        title="Global Pi-hole blocking state"
      >
        <span class="status" :class="blockingEnabled ? 'status-success' : 'status-warning'" />
        Blocking {{ blockingEnabled ? 'enabled' : 'disabled' }}
      </div>
    </template>
    <button
      class="btn btn-ghost btn-square btn-sm"
      aria-label="Refresh connection status"
      title="Refresh connection status"
      :disabled="loading"
      @click="refresh"
    >
      <RefreshIcon class="size-4" :class="loading && 'animate-spin'" />
    </button>
    <div
      v-if="lastUpdated"
      class="hidden text-sm opacity-60 sm:block"
      :title="`Last checked ${lastUpdated.toLocaleTimeString()}`"
    >
      {{ lastUpdated.toLocaleTimeString() }}
    </div>
  </div>
</template>
