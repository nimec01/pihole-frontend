<script setup lang="ts">
useHead({ title: 'Blocking control' });
</script>

<template>
  <div class="space-y-6">
    <header>
      <h1 class="text-3xl font-bold">
        Blocking control
      </h1>
      <p class="mt-1 opacity-70">
        Pause or resume ad blocking for <strong>your machine only</strong>.
      </p>
    </header>

    <MachineBlockingControl />
  </div>
</template>
