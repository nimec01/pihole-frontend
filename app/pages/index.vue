<script setup lang="ts">
import RefreshIcon from '~icons/lucide/refresh-cw';

const { health, loading, refresh, lastUpdated, isConnected, blockingEnabled } = usePiholeHealth();

const authStateLabel = computed(() => {
  if (!health.value?.configured) {
    return 'Not configured';
  }
  if (!health.value.reachable) {
    return 'Unavailable';
  }
  return health.value.authenticated ? 'Authenticated' : 'Auth failed';
});
</script>

<template>
  <div class="space-y-6">
    <header>
      <h1 class="text-3xl font-bold">
        Connection &amp; setup
      </h1>
      <p class="mt-1 opacity-70">
        Connect this frontend to your Pi-hole instance.
      </p>
    </header>

    <div v-if="!health" class="card card-border">
      <div class="card-body">
        <div class="skeleton h-8 w-full" />
        <div class="skeleton h-8 w-2/3" />
      </div>
    </div>

    <template v-else>
      <div v-if="!health.configured" class="space-y-4">
        <div role="alert" class="alert alert-warning sm:alert-horizontal">
          <span>
            <strong>Pi-hole is not configured yet.</strong>
            The frontend needs the Pi-hole URL and API token before it can connect.
          </span>
        </div>

        <div class="card card-border">
          <div class="card-body">
            <h2 class="card-title">
              Set up your connection
            </h2>
            <ol class="list-decimal space-y-2 pl-5">
              <li>
                Create a <code>.env</code> file in the project root (copy from
                <code>.env.example</code>).
              </li>
              <li>
                Set <code>NUXT_PIHOLE_URL</code> to your Pi-hole instance URL, e.g.
                <code>http://192.168.1.10:8080</code>.
              </li>
              <li>
                Set <code>NUXT_PIHOLE_TOKEN</code> to your Pi-hole web interface
                password or an app password (Pi-hole v6 uses session-based
                authentication).
              </li>
              <li>Restart the app and reload this page.</li>
            </ol>
            <div class="mockup-code mt-4">
              <pre data-prefix="$"><code>NUXT_PIHOLE_URL=http://192.168.1.10:8080</code></pre>
              <pre data-prefix="$"><code>NUXT_PIHOLE_TOKEN=your-password-here</code></pre>
            </div>
            <div class="card-actions mt-4">
              <button class="btn" :disabled="loading" @click="refresh">
                Check again
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="space-y-6">
        <div role="alert" class="alert sm:alert-horizontal" :class="isConnected ? 'alert-success' : 'alert-error'">
          <span>
            <template v-if="isConnected">
              Connected to Pi-hole at <code>{{ health.url }}</code>.
            </template>
            <template v-else-if="health.reachable">
              Pi-hole at <code>{{ health.url }}</code> is reachable but authentication failed.
            </template>
            <template v-else>
              Pi-hole at <code>{{ health.url }}</code> is not reachable.
            </template>
          </span>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="card card-border">
            <div class="card-body">
              <h2 class="card-title">
                Connection
              </h2>
              <dl class="space-y-3">
                <div class="flex items-center justify-between gap-4">
                  <dt class="opacity-70">
                    Pi-hole
                  </dt>
                  <dd>
                    <span class="badge gap-1" :class="health.reachable ? 'badge-success' : 'badge-error'">
                      <span class="status" :class="health.reachable ? 'status-success' : 'status-error'" />
                      {{ health.reachable ? 'Reachable' : 'Unreachable' }}
                    </span>
                  </dd>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <dt class="opacity-70">
                    Authentication
                  </dt>
                  <dd>
                    <span class="badge gap-1" :class="health.authenticated ? 'badge-success' : 'badge-error'">
                      <span class="status" :class="health.authenticated ? 'status-success' : 'status-error'" />
                      {{ authStateLabel }}
                    </span>
                  </dd>
                </div>
                <div v-if="health.authenticated" class="flex items-center justify-between gap-4">
                  <dt class="opacity-70">
                    Blocking (global)
                  </dt>
                  <dd>
                    <span class="badge gap-1" :class="blockingEnabled ? 'badge-success' : 'badge-warning'">
                      <span class="status" :class="blockingEnabled ? 'status-success' : 'status-warning'" />
                      {{ blockingEnabled ? 'Enabled' : 'Disabled' }}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div class="card card-border">
            <div class="card-body">
              <h2 class="card-title">
                Instance
              </h2>
              <dl class="space-y-3">
                <div class="flex items-center justify-between gap-4">
                  <dt class="opacity-70">
                    URL
                  </dt>
                  <dd class="break-all text-right font-mono text-sm">
                    {{ health.url }}
                  </dd>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <dt class="opacity-70">
                    Last checked
                  </dt>
                  <dd>{{ lastUpdated ? lastUpdated.toLocaleTimeString() : '—' }}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div class="card-actions">
          <button class="btn" :disabled="loading" @click="refresh">
            <RefreshIcon class="size-4" :class="loading && 'animate-spin'" />
            Refresh status
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
