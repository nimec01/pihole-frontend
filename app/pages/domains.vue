<script setup lang="ts">
import BanIcon from '~icons/lucide/ban';
import CheckIcon from '~icons/lucide/check';
import RefreshIcon from '~icons/lucide/refresh-cw';
import ShieldCheckIcon from '~icons/lucide/shield-check';
import TriangleAlertIcon from '~icons/lucide/triangle-alert';
import XIcon from '~icons/lucide/x';

useHead({ title: 'Domain rules' });

const { selected: machine } = usePiholeMachine();

const ip = computed(() => machine.value?.ip ?? null);
const {
  blocked,
  allowed,
  conflicts,
  loading,
  actionLoading,
  error,
  actionError,
  lastUpdated,
  refresh,
  addRule,
  removeRule,
  isPending,
} = usePiholeRules(ip);

const newDomain = ref('');
const inputError = ref<string | null>(null);

const trimmedDomain = computed(() => newDomain.value.trim().toLowerCase());

function applyNewRule(type: 'block' | 'allow') {
  const domain = trimmedDomain.value;
  if (!domain) {
    inputError.value = 'Enter a domain first.';
    return;
  }
  if (/\s/.test(domain)) {
    inputError.value = 'Domains cannot contain spaces.';
    return;
  }
  inputError.value = null;
  void addRule(type, domain);
  newDomain.value = '';
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-3xl font-bold">
          Domain rules
        </h1>
        <p class="mt-1 opacity-70">
          Block or allow domains for <strong>your machine only</strong>.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="machine" class="badge badge-success gap-1">
          <span class="status status-success" />
          {{ machine.ip }}
        </span>
        <span v-if="lastUpdated" class="text-sm opacity-60" :title="`Last updated ${lastUpdated.toLocaleTimeString()}`">
          {{ lastUpdated.toLocaleTimeString() }}
        </span>
        <button class="btn btn-ghost btn-sm" aria-label="Refresh domain rules" title="Refresh domain rules" :disabled="loading" @click="refresh">
          <RefreshIcon class="size-4" :class="loading && 'animate-spin'" />
        </button>
      </div>
    </header>

    <div v-if="!machine" role="alert" class="alert alert-warning sm:alert-horizontal">
      <span>
        <strong>No machine identified yet.</strong>
        <NuxtLink to="/overview" class="link">Identify your machine</NuxtLink>
        on the overview page to manage its domain rules.
      </span>
    </div>

    <template v-else>
      <div v-if="error" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>Could not load the domain rules.</strong>
          {{ error }}
        </span>
      </div>

      <div v-if="actionError" role="alert" class="alert alert-error sm:alert-horizontal">
        <span>
          <strong>The last action failed.</strong>
          {{ actionError }}
        </span>
      </div>

      <div v-if="conflicts.length" role="alert" class="alert alert-warning sm:alert-horizontal">
        <TriangleAlertIcon class="size-5 shrink-0" />
        <span>
          <strong>Conflicting rules detected.</strong>
          These domains are present in both your blocklist and allowlist:
          <span class="font-mono">{{ conflicts.join(', ') }}</span>
        </span>
      </div>

      <section class="card card-border">
        <div class="card-body">
          <h2 class="card-title">
            Add a rule
          </h2>
          <div class="flex flex-wrap items-center gap-2">
            <label class="input grow">
              <input v-model="newDomain" type="text" placeholder="example.com" class="grow" @keyup.enter="applyNewRule('block')">
            </label>
            <button class="btn btn-error" :disabled="actionLoading" @click="applyNewRule('block')">
              <BanIcon class="size-4" />
              Block
            </button>
            <button class="btn btn-success" :disabled="actionLoading" @click="applyNewRule('allow')">
              <CheckIcon class="size-4" />
              Allow
            </button>
          </div>
          <p v-if="inputError" class="label text-error">
            {{ inputError }}
          </p>
          <p v-else class="label">
            Applies to <code>{{ ip }}</code> only. Other machines are not affected.
          </p>
        </div>
      </section>

      <div v-if="loading && !blocked.length && !allowed.length" class="grid gap-4 lg:grid-cols-2">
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

      <div v-else class="grid gap-4 lg:grid-cols-2">
        <section class="card card-border">
          <div class="card-body">
            <h2 class="card-title flex items-center gap-2">
              <BanIcon class="size-5 text-error" />
              Blocked domains
              <span class="badge badge-ghost badge-sm">{{ blocked.length }}</span>
            </h2>
            <ul v-if="blocked.length" class="divide-y divide-base-200">
              <li v-for="rule in blocked" :key="rule.id" class="flex items-center justify-between gap-2 py-2">
                <span class="font-mono text-sm break-all">{{ rule.domain }}</span>
                <button
                  class="btn btn-ghost btn-xs text-error"
                  :disabled="actionLoading || isPending(rule.domain, 'block')"
                  :title="`Remove ${rule.domain} from the blocklist`"
                  @click="removeRule('block', rule.domain)"
                >
                  <RefreshIcon v-if="isPending(rule.domain, 'block')" class="size-3 animate-spin" />
                  <XIcon v-else class="size-3" />
                  Remove
                </button>
              </li>
            </ul>
            <div v-else class="py-6 text-center text-sm opacity-60">
              No blocked domains yet. Add one above.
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
                <span class="font-mono text-sm break-all">{{ rule.domain }}</span>
                <button
                  class="btn btn-ghost btn-xs text-error"
                  :disabled="actionLoading || isPending(rule.domain, 'allow')"
                  :title="`Remove ${rule.domain} from the allowlist`"
                  @click="removeRule('allow', rule.domain)"
                >
                  <RefreshIcon v-if="isPending(rule.domain, 'allow')" class="size-3 animate-spin" />
                  <XIcon v-else class="size-3" />
                  Remove
                </button>
              </li>
            </ul>
            <div v-else class="py-6 text-center text-sm opacity-60">
              No allowed domains yet. Add one above.
            </div>
          </div>
        </section>
      </div>

      <div v-if="conflicts.length" class="card card-border">
        <div class="card-body text-sm opacity-70">
          <p>
            <strong>Tip:</strong> when a domain is on both lists, Pi-hole's allowlist takes
            precedence and the domain is not blocked. Remove it from one list to resolve
            the conflict.
          </p>
        </div>
      </div>
    </template>
  </div>
</template>
