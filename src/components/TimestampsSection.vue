<script setup lang="ts">
import CollapsibleCard from './CollapsibleCard.vue';
import SectionError from './SectionError.vue';
import type { SectionState } from '../composables/useVideo';
import type { TimecodeEntry } from '../lib/youtube';

defineProps<{
  state: SectionState;
  entries: TimecodeEntry[];
  error: string;
  statusText: string;
}>();
defineEmits<{ (e: 'retry'): void; (e: 'seek', seconds: number): void }>();
</script>

<template>
  <CollapsibleCard title="Time stamps" :default-open="true">
    <div v-if="state === 'loading'">
      <div class="space-y-3" role="status" aria-label="Loading">
        <div v-for="i in 6" :key="i" class="flex items-center gap-3">
          <div class="skeleton h-4 w-12 flex-none"></div>
          <div class="skeleton h-4" :style="{ width: `${75 - ((i * 13) % 30)}%` }"></div>
        </div>
      </div>
      <p v-if="statusText" class="mt-4 text-xs text-on-surface-variant">{{ statusText }}</p>
    </div>
    <SectionError v-else-if="state === 'error'" :message="error" @retry="$emit('retry')" />
    <ul v-else-if="state === 'done'" class="space-y-1">
      <li v-for="(entry, i) in entries" :key="i">
        <button
          v-if="entry.seconds !== null"
          type="button"
          class="flex w-full items-baseline gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface"
          @click="$emit('seek', entry.seconds)"
        >
          <span class="flex-none font-mono text-sm font-medium text-primary">{{ entry.time }}</span>
          <span class="text-sm text-on-surface">{{ entry.label }}</span>
        </button>
        <div v-else class="flex items-baseline gap-3 px-2 py-1.5">
          <span class="text-sm text-on-surface">{{ entry.time }} {{ entry.label }}</span>
        </div>
      </li>
    </ul>
  </CollapsibleCard>
</template>
