<script setup lang="ts">
const route = useRoute();

function isActive(path: string): boolean {
  return route.path.startsWith(path);
}
</script>

<template>
  <div class="min-h-screen bg-base-200">
    <div class="navbar sticky top-0 z-40 border-b border-base-300 bg-base-200">
      <div class="navbar-start">
        <NuxtLink to="/overview" class="btn btn-ghost text-xl">
          Pi-hole Frontend
        </NuxtLink>
      </div>
      <div class="navbar-center hidden lg:flex">
        <ul class="menu menu-horizontal px-1">
          <li>
            <NuxtLink to="/overview" :class="isActive('/overview') && 'menu-active'">
              Overview
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/dashboard" :class="isActive('/dashboard') && 'menu-active'">
              Dashboard
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/queries" :class="isActive('/queries') && 'menu-active'">
              Query log
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/blocking" :class="isActive('/blocking') && 'menu-active'">
              Blocking
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/domains" :class="isActive('/domains') && 'menu-active'">
              Domain rules
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/lists" :class="isActive('/lists') && 'menu-active'">
              Blocklists
            </NuxtLink>
          </li>
        </ul>
      </div>
      <div class="navbar-end">
        <PiholeHealthIndicator />
      </div>
    </div>
    <main class="mx-auto w-full max-w-6xl px-4 py-6">
      <NuxtPage />
    </main>
  </div>
</template>
