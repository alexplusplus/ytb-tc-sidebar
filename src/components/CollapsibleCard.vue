<script setup lang="ts">
import { ref } from 'vue';
import ChevronIcon from './ChevronIcon.vue';

const props = withDefaults(defineProps<{ title: string; defaultOpen?: boolean }>(), {
  defaultOpen: true,
});

const open = ref(props.defaultOpen);
</script>

<template>
  <section class="rounded-xl bg-surface-container-lowest shadow-ambient">
    <button
      type="button"
      class="flex w-full items-center gap-2 px-4 py-3 text-left"
      :aria-expanded="open"
      @click="open = !open"
    >
      <h2 class="flex-1 text-sm font-semibold text-on-surface">{{ title }}</h2>
      <ChevronIcon :open="open" />
    </button>
    <div v-show="open" class="px-4 pb-4">
      <slot />
    </div>
  </section>
</template>
