<script setup lang="ts">
defineProps<{ message: string }>();
defineEmits<{ (e: 'retry'): void }>();
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm text-error">{{ message }}</p>
    <button type="button" class="btn-pill-outline" @click="$emit('retry')">Retry</button>
  </div>
</template>
