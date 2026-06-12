import { reactive, ref } from 'vue';
import {
  ApiError,
  ensureTranscript,
  getSummary,
  getTimecodes,
  getTimecodesStatus,
  getTranscriptCache,
} from '../lib/api';
import { parseTimecodes, type TimecodeEntry } from '../lib/youtube';

export type SectionState = 'idle' | 'loading' | 'done' | 'error';

// Same cadence as the web app: poll every 3s, up to 200 polls (~10 min).
const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 200;

const FALLBACK_ERROR = 'Something went wrong. Please try again.';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message && err.name !== 'AbortError') return err.message;
  return FALLBACK_ERROR;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

/**
 * Orchestrates the load of one video: transcript-cache check → ensure
 * transcript → summary and timecodes in parallel (with the background-job
 * polling branch for timecodes). Each section keeps independent state so
 * skeletons resolve independently; a new load() cancels everything in flight.
 */
export function useVideo() {
  const videoId = ref<string | null>(null);
  /** Changes on every context-menu click — keys the player so playback restarts. */
  const loadKey = ref(0);
  /** Title returned by the backend; the player title takes precedence in the UI. */
  const apiVideoTitle = ref<string | null>(null);

  const summary = reactive({ state: 'idle' as SectionState, text: '', error: '' });
  const timestamps = reactive({
    state: 'idle' as SectionState,
    entries: [] as TimecodeEntry[],
    error: '',
    statusText: '',
  });

  let runToken = 0;
  let controller: AbortController | null = null;
  let transcriptReady = false;

  const isStale = (token: number) => token !== runToken;

  function applyTimecodes(text: string, title?: string | null) {
    timestamps.entries = parseTimecodes(text);
    timestamps.state = 'done';
    timestamps.statusText = '';
    if (title && !apiVideoTitle.value) apiVideoTitle.value = title;
  }

  async function runSummary(id: string, token: number, signal: AbortSignal) {
    summary.state = 'loading';
    summary.error = '';
    try {
      const res = await getSummary(id, signal);
      if (isStale(token)) return;
      summary.text = res.summary;
      summary.state = 'done';
    } catch (err) {
      if (isStale(token) || signal.aborted) return;
      console.error('[ytb-tc] summary failed:', err);
      summary.error = errorMessage(err);
      summary.state = 'error';
    }
  }

  async function pollTimecodes(id: string, token: number, signal: AbortSignal) {
    try {
      for (let i = 0; i < MAX_POLLS; i++) {
        await sleep(POLL_INTERVAL_MS, signal);
        if (isStale(token)) return;
        const status = await getTimecodesStatus(id, signal);
        if (isStale(token)) return;
        if (status.status === 'done' && status.timecodes != null) {
          applyTimecodes(status.timecodes, status.video_title);
          return;
        }
        if (status.status === 'error') {
          throw new Error('Timestamp generation failed. Please try again.');
        }
        const elapsed = Math.round(((i + 1) * POLL_INTERVAL_MS) / 1000);
        timestamps.statusText = `Processing timestamps... (${elapsed}s)`;
      }
      throw new Error('Timed out waiting for timestamps. Please try again.');
    } catch (err) {
      if (isStale(token) || signal.aborted) return;
      console.error('[ytb-tc] timecodes polling failed:', err);
      timestamps.error = errorMessage(err);
      timestamps.state = 'error';
      timestamps.statusText = '';
    }
  }

  async function runTimecodes(id: string, token: number, signal: AbortSignal) {
    timestamps.state = 'loading';
    timestamps.error = '';
    timestamps.statusText = 'Processing timestamps...';
    try {
      const res = await getTimecodes(id, signal);
      if (isStale(token)) return;
      if (res.timecodes != null) {
        applyTimecodes(res.timecodes, res.video_title);
      } else {
        // Advanced/background path: the job was queued, poll until done.
        await pollTimecodes(id, token, signal);
      }
    } catch (err) {
      if (isStale(token) || signal.aborted) return;
      console.error('[ytb-tc] timecodes failed:', err);
      timestamps.error = errorMessage(err);
      timestamps.state = 'error';
      timestamps.statusText = '';
    }
  }

  /** Fetches the transcript once per video; both sections depend on it. */
  async function ensureTranscriptOnce(id: string, signal: AbortSignal): Promise<void> {
    if (transcriptReady) return;
    await ensureTranscript(id, signal);
    transcriptReady = true;
  }

  async function load(id: string, key?: number) {
    runToken += 1;
    const token = runToken;
    controller?.abort();
    controller = new AbortController();
    const signal = controller.signal;

    videoId.value = id;
    loadKey.value = key ?? Date.now();
    apiVideoTitle.value = null;
    transcriptReady = false;
    summary.state = 'loading';
    summary.text = '';
    summary.error = '';
    timestamps.state = 'loading';
    timestamps.entries = [];
    timestamps.error = '';
    timestamps.statusText = 'Checking database...';

    try {
      // undefined (HTTP 204) = nothing cached for this video yet.
      const cache = await getTranscriptCache(id, signal);
      if (isStale(token)) return;

      if (cache?.status === 'timecodes' && cache.data != null) {
        // UC2: warm cache — timecodes are ready, only the summary may need work.
        transcriptReady = true;
        applyTimecodes(cache.data, cache.video_title);
        void runSummary(id, token, signal);
      } else if (cache?.status === 'processing') {
        // A background timecodes job is already running for this video.
        transcriptReady = true;
        void runSummary(id, token, signal);
        timestamps.statusText = 'Processing timestamps...';
        void pollTimecodes(id, token, signal);
      } else if (cache?.status === 'transcript') {
        transcriptReady = true;
        void runSummary(id, token, signal);
        void runTimecodes(id, token, signal);
      } else {
        // UC1: cold cache — fetch the transcript first, then fan out.
        timestamps.statusText = 'Retrieving transcript...';
        await ensureTranscriptOnce(id, signal);
        if (isStale(token)) return;
        void runSummary(id, token, signal);
        void runTimecodes(id, token, signal);
      }
    } catch (err) {
      if (isStale(token) || signal.aborted) return;
      console.error('[ytb-tc] video load failed:', err);
      const message = errorMessage(err);
      summary.state = 'error';
      summary.error = message;
      timestamps.state = 'error';
      timestamps.error = message;
      timestamps.statusText = '';
    }
  }

  async function retrySummary() {
    const id = videoId.value;
    if (!id || !controller || summary.state === 'loading') return;
    const token = runToken;
    const signal = controller.signal;
    summary.state = 'loading';
    summary.error = '';
    try {
      await ensureTranscriptOnce(id, signal);
    } catch (err) {
      if (isStale(token) || signal.aborted) return;
      summary.error = errorMessage(err);
      summary.state = 'error';
      return;
    }
    if (isStale(token)) return;
    await runSummary(id, token, signal);
  }

  async function retryTimestamps() {
    const id = videoId.value;
    if (!id || !controller || timestamps.state === 'loading') return;
    const token = runToken;
    const signal = controller.signal;
    timestamps.state = 'loading';
    timestamps.error = '';
    timestamps.statusText = 'Retrieving transcript...';
    try {
      await ensureTranscriptOnce(id, signal);
    } catch (err) {
      if (isStale(token) || signal.aborted) return;
      timestamps.error = errorMessage(err);
      timestamps.state = 'error';
      timestamps.statusText = '';
      return;
    }
    if (isStale(token)) return;
    await runTimecodes(id, token, signal);
  }

  return {
    videoId,
    loadKey,
    apiVideoTitle,
    summary,
    timestamps,
    load,
    retrySummary,
    retryTimestamps,
  };
}
