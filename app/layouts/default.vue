<template>
  <div class="min-h-screen bg-base-200">
    <div class="navbar sticky top-0 z-40 border-b border-base-300 bg-base-200">
      <div class="navbar-start">
        <NuxtLink to="/" class="btn btn-ghost text-xl">
          Pi-hole Frontend
        </NuxtLink>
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
