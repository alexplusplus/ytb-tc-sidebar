<script setup lang="ts">
withDefaults(defineProps<{ widths?: string[] }>(), {
  widths: () => ['70%', '55%', '65%', '50%', '60%', '45%'],
});
</script>

<template>
  <div class="space-y-3" role="status" aria-label="Loading">
    <div v-for="(w, i) in widths" :key="i" class="skeleton h-4" :style="{ width: w }"></div>
  </div>
</template>
