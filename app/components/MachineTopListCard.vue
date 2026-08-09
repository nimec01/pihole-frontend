<script setup lang="ts">
export interface MachineTopItem {
  label: string;
  sublabel?: string;
  count: number;
}

defineProps<{
  title: string;
  subtitle?: string;
  items: MachineTopItem[];
  emptyLabel?: string;
}>();
</script>

<template>
  <div class="card card-border">
    <div class="card-body">
      <h2 class="card-title">
        {{ title }}
        <span v-if="subtitle" class="badge badge-ghost badge-sm">
          {{ subtitle }}
        </span>
      </h2>
      <ul v-if="items.length" class="list mt-1">
        <li v-for="(item, index) in items" :key="item.label" class="list-row">
          <div class="w-6 shrink-0 text-sm opacity-50">
            {{ index + 1 }}
          </div>
          <div class="min-w-0">
            <div class="truncate font-mono text-sm">
              {{ item.label }}
            </div>
            <div v-if="item.sublabel" class="truncate text-xs opacity-60">
              {{ item.sublabel }}
            </div>
          </div>
          <span class="badge badge-ghost badge-sm shrink-0">{{ item.count }}</span>
        </li>
      </ul>
      <p v-else class="text-sm opacity-60">
        {{ emptyLabel ?? 'No data yet.' }}
      </p>
    </div>
  </div>
</template>
