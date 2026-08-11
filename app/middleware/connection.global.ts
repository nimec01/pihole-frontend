import type { PiholeHealth } from '../composables/usePiholeHealth';

export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path.startsWith('/overview')) {
    return;
  }

  let health: PiholeHealth | null = null;
  try {
    health = await $fetch<PiholeHealth>('/api/pihole/health');
  } catch {
    // Treat an unreachable local API as not connected and fall through to the redirect.
  }

  const connected = health?.configured === true && health?.reachable === true && health?.error === null;
  if (!connected) {
    return navigateTo('/overview', { replace: true });
  }
});
