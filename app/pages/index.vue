<script setup lang="ts">
import CheckIcon from '~icons/lucide/check';
import RefreshIcon from '~icons/lucide/refresh-cw';

const { health, loading, refresh, lastUpdated, isConnected, blockingEnabled, authStatus, authLabel } = usePiholeHealth();

const {
  detection: machineDetection,
  loading: machineLoading,
  error: machineError,
  selected: machine,
  manualEnabled,
  selectIp,
  refresh: refreshMachine,
  isValidIpv4,
} = usePiholeMachine();

const manualIp = ref('');
const manualError = ref<string | null>(null);

function applyManualIp() {
  const ip = manualIp.value.trim();
  if (!isValidIpv4(ip)) {
    manualError.value = 'Enter a valid IPv4 address, e.g. 192.168.1.50';
    return;
  }
  manualError.value = null;
  selectIp(ip, 'manual');
  manualIp.value = '';
}

function useDetectedIp() {
  if (machineDetection.value?.detected) {
    selectIp(machineDetection.value.detected.ip, 'auto');
  }
}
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
            The frontend needs the Pi-hole URL before it can connect. An API token is
            optional when Pi-hole allows unauthenticated API access.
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
                authentication). This is optional if your Pi-hole allows
                unauthenticated API access.
              </li>
              <li>Restart the app and reload this page.</li>
            </ol>
            <div class="mockup-code mt-4">
              <pre data-prefix="$"><code>NUXT_PIHOLE_URL=http://192.168.1.10:8080</code></pre>
              <pre data-prefix="$"><code>NUXT_PIHOLE_TOKEN=your-password-here # optional if Pi-hole allows unauthenticated access</code></pre>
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
        <div
          role="alert"
          class="alert sm:alert-horizontal"
          :class="isConnected ? 'alert-success' : authStatus === 'auth-required' ? 'alert-warning' : 'alert-error'"
        >
          <span>
            <template v-if="isConnected">
              <template v-if="authStatus === 'unauthenticated'">
                Connected to Pi-hole at <code>{{ health.url }}</code> via unauthenticated
                API access.
              </template>
              <template v-else>
                Connected to Pi-hole at <code>{{ health.url }}</code>.
              </template>
            </template>
            <template v-else-if="health.reachable && authStatus === 'auth-required'">
              Pi-hole at <code>{{ health.url }}</code> requires authentication, but no API
              token is configured. Set <code>NUXT_PIHOLE_TOKEN</code> or enable
              unauthenticated API access in Pi-hole.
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
                    <span
                      class="badge gap-1"
                      :class="{
                        'badge-success': authStatus === 'authenticated' || authStatus === 'unauthenticated',
                        'badge-warning': authStatus === 'auth-required',
                        'badge-error': authStatus === 'auth-failed' || authStatus === 'unavailable',
                      }"
                      :title="authStatus === 'unauthenticated' ? 'Pi-hole allows unauthenticated API access' : undefined"
                    >
                      <span
                        class="status"
                        :class="{
                          'status-success': authStatus === 'authenticated' || authStatus === 'unauthenticated',
                          'status-warning': authStatus === 'auth-required',
                          'status-error': authStatus === 'auth-failed' || authStatus === 'unavailable',
                        }"
                      />
                      {{ authLabel }}
                    </span>
                  </dd>
                </div>
                <div v-if="health.blocking !== null" class="flex items-center justify-between gap-4">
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

    <section class="card card-border">
      <div class="card-body">
        <h2 class="card-title">
          Your machine
        </h2>
        <p class="opacity-70">
          The machine of the client currently viewing this page. The address is auto-detected
          from the connection and Pi-hole, and can be overridden.
        </p>

        <div v-if="!machineDetection" class="space-y-3">
          <div class="skeleton h-8 w-full" />
          <div class="skeleton h-8 w-2/3" />
        </div>

        <template v-else>
          <div v-if="machineError" role="alert" class="alert alert-error sm:alert-horizontal">
            <span>{{ machineError }}</span>
          </div>
          <div v-else-if="!machineDetection.configured" role="alert" class="alert alert-warning sm:alert-horizontal">
            <span>
              Connect Pi-hole to confirm which address it knows this client by. The connecting
              IP is still detected and shown below.
            </span>
          </div>
          <div v-else-if="!machineDetection.reachable" role="alert" class="alert alert-warning sm:alert-horizontal">
            <span>
              Pi-hole is currently unreachable, so the detected IP could not be verified against it.
            </span>
          </div>

          <div v-if="machine" class="flex flex-wrap items-center gap-3">
            <span class="badge badge-success gap-1">
              <span class="status status-success" />
              Managing {{ machine.ip }}
            </span>
            <span class="badge">
              {{ machine.source === 'manual' ? 'Manual selection' : 'Auto-detected' }}
            </span>
          </div>

          <fieldset class="fieldset">
            <legend class="fieldset-legend">
              Detected address
            </legend>
            <div v-if="machineDetection.detected" class="flex flex-wrap items-center gap-2 rounded-box border border-base-300 p-3">
              <span class="font-mono text-lg">{{ machineDetection.detected.ip }}</span>
              <span class="badge badge-sm" :class="machineDetection.detected.known ? 'badge-success' : 'badge'">
                {{ machineDetection.detected.known ? 'Known to Pi-hole' : 'Not yet seen by Pi-hole' }}
              </span>
              <span v-if="machineDetection.detected.name" class="text-sm opacity-70">
                {{ machineDetection.detected.name }}
              </span>
            </div>
            <div v-else role="alert" class="alert alert-warning">
              <span>
                Could not determine the connecting client IP. Check that the frontend is not
                behind a proxy that hides the real client address.
              </span>
            </div>
            <p class="label">
              The IP this browser connected from, cross-referenced with Pi-hole.
            </p>
          </fieldset>

          <fieldset v-if="manualEnabled" class="fieldset">
            <legend class="fieldset-legend">
              Manual override
            </legend>
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="manualIp"
                type="text"
                placeholder="e.g. 192.168.1.50"
                class="input"
                :class="manualError && 'input-error'"
                @keyup.enter="applyManualIp"
              >
              <button class="btn" :disabled="machineLoading" @click="applyManualIp">
                <CheckIcon class="size-4" />
                Use this IP
              </button>
              <button
                v-if="machine?.source === 'manual'"
                class="btn btn-ghost"
                :disabled="machineLoading"
                @click="useDetectedIp"
              >
                Use detected IP again
              </button>
              <button
                class="btn btn-ghost"
                aria-label="Re-detect machine IP"
                title="Re-detect machine IP"
                :disabled="machineLoading"
                @click="refreshMachine"
              >
                <RefreshIcon class="size-4" :class="machineLoading && 'animate-spin'" />
              </button>
            </div>
            <p v-if="manualError" class="label text-error">
              {{ manualError }}
            </p>
            <p v-else class="label">
              Use this when the connecting IP differs from the IP Pi-hole records for this
              machine (e.g. behind NAT or a VPN). Applies only to this browser.
            </p>
          </fieldset>
        </template>
      </div>
    </section>
  </div>
</template>
