<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ChevronIcon from './ChevronIcon.vue';
import { buildEmbedUrl, EMBED_ERROR_MESSAGES, YouTubeEmbedPlayer } from '../lib/player';

const props = defineProps<{ videoId: string; title: string }>();
const emit = defineEmits<{ (e: 'title', title: string): void }>();

const collapsed = ref(false);
const iframeEl = ref<HTMLIFrameElement | null>(null);
const embedError = ref<string | null>(null);
let player: YouTubeEmbedPlayer | null = null;

const embedSrc = buildEmbedUrl(props.videoId);
const watchUrl = computed(() => `https://www.youtube.com/watch?v=${props.videoId}`);

onMounted(() => {
  if (!iframeEl.value) return;
  player = new YouTubeEmbedPlayer(iframeEl.value, {
    onTitle: (t) => emit('title', t),
    onError: (code) => {
      embedError.value = EMBED_ERROR_MESSAGES[code] ?? `Playback failed (error ${code}).`;
    },
  });
});

onBeforeUnmount(() => {
  player?.destroy();
  player = null;
});

function seekTo(seconds: number) {
  if (embedError.value) {
    // UC5 fallback: the embed cannot play, open the video on YouTube instead.
    window.open(`${watchUrl.value}&t=${Math.floor(seconds)}s`, '_blank', 'noopener');
    return;
  }
  player?.seekTo(seconds);
}

defineExpose({ seekTo });
</script>

<template>
  <section class="flex-none border-b border-outline/20 bg-surface-container-lowest px-4 py-3">
    <button
      type="button"
      class="flex w-full items-center gap-2 text-left"
      :aria-expanded="!collapsed"
      @click="collapsed = !collapsed"
    >
      <ChevronIcon :open="!collapsed" />
      <h1 class="flex-1 truncate text-sm font-semibold text-on-surface" :title="title">
        {{ title || 'YouTube video' }}
      </h1>
    </button>
    <!-- Collapsing hides the player visually but keeps the iframe mounted so audio keeps playing. -->
    <div :class="collapsed ? 'h-0 overflow-hidden' : 'mt-3'">
      <div
        v-if="embedError"
        class="mb-3 rounded-xl border border-outline/30 bg-surface px-4 py-3 text-sm text-on-surface-variant"
      >
        {{ embedError }}
        <a
          :href="watchUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="font-medium text-primary hover:underline"
        >
          Open on YouTube
        </a>
      </div>
      <div v-show="!embedError" class="aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          ref="iframeEl"
          :src="embedSrc"
          class="h-full w-full"
          title="YouTube video player"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>
    </div>
  </section>
</template>
