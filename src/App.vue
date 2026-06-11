<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import SummarySection from './components/SummarySection.vue';
import TimestampsSection from './components/TimestampsSection.vue';
import VideoSection from './components/VideoSection.vue';
import { useVideo } from './composables/useVideo';

const { videoId, loadKey, apiVideoTitle, summary, timestamps, load, retrySummary, retryTimestamps } =
  useVideo();

const playerTitle = ref('');
const videoTitle = computed(() => playerTitle.value || apiVideoTitle.value || '');
const videoSection = ref<InstanceType<typeof VideoSection> | null>(null);

interface CurrentVideo {
  videoId?: string;
  ts?: number;
}

function onNewVideo(value: CurrentVideo | undefined) {
  if (!value?.videoId) return;
  playerTitle.value = '';
  void load(value.videoId, value.ts);
}

onMounted(async () => {
  if (typeof chrome !== 'undefined' && chrome.storage?.session) {
    const { currentVideo } = await chrome.storage.session.get('currentVideo');
    onNewVideo(currentVideo);
    // Right-clicking another video while the panel is open: the service worker
    // updates storage.session and this listener cancels + reloads.
    chrome.storage.session.onChanged.addListener((changes) => {
      if (changes.currentVideo) onNewVideo(changes.currentVideo.newValue as CurrentVideo);
    });
  } else {
    // `vite dev` preview outside the extension: sidepanel.html?v=<videoId>
    const devVideoId = new URLSearchParams(location.search).get('v');
    if (devVideoId) onNewVideo({ videoId: devVideoId, ts: Date.now() });
  }
});

function onSeek(seconds: number) {
  videoSection.value?.seekTo(seconds);
}
</script>

<template>
  <div
    v-if="!videoId"
    class="flex h-screen flex-col items-center justify-center gap-2 px-8 text-center"
  >
    <p class="text-sm font-semibold text-on-surface">No video selected</p>
    <p class="text-sm text-on-surface-variant">
      Right-click a YouTube video link and choose
      <span class="font-medium text-on-surface">“Open video in sidebar”</span>.
    </p>
  </div>
  <div v-else class="flex h-screen flex-col">
    <VideoSection
      ref="videoSection"
      :key="loadKey"
      :video-id="videoId"
      :title="videoTitle"
      @title="playerTitle = $event"
    />
    <main class="flex-1 space-y-4 overflow-y-auto px-4 py-4">
      <SummarySection
        :state="summary.state"
        :text="summary.text"
        :error="summary.error"
        @retry="retrySummary"
      />
      <TimestampsSection
        :state="timestamps.state"
        :entries="timestamps.entries"
        :error="timestamps.error"
        :status-text="timestamps.statusText"
        @retry="retryTimestamps"
        @seek="onSeek"
      />
    </main>
  </div>
</template>
