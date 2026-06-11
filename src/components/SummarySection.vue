<script setup lang="ts">
import { computed } from 'vue';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import CollapsibleCard from './CollapsibleCard.vue';
import SectionError from './SectionError.vue';
import SkeletonLines from './SkeletonLines.vue';
import type { SectionState } from '../composables/useVideo';

const props = defineProps<{ state: SectionState; text: string; error: string }>();
defineEmits<{ (e: 'retry'): void }>();

const html = computed(() => {
  if (!props.text) return '';
  return DOMPurify.sanitize(marked.parse(props.text, { async: false }));
});
</script>

<template>
  <CollapsibleCard title="Summary" :default-open="true">
    <SkeletonLines v-if="state === 'loading'" :widths="['90%', '75%', '85%', '60%', '80%', '70%']" />
    <SectionError v-else-if="state === 'error'" :message="error" @retry="$emit('retry')" />
    <div v-else-if="state === 'done'" class="summary-content" v-html="html"></div>
  </CollapsibleCard>
</template>
