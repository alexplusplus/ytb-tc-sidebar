<script setup lang="ts">
defineProps<{ open: boolean }>();
</script>

<template>
  <svg
    class="h-4 w-4 flex-none text-on-surface-variant transition-transform duration-200"
    :class="{ '-rotate-90': !open }"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
  </svg>
</template>
