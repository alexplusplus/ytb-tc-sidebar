import { AGENT_API_KEY, API_BASE_URL, SUMMARY_PATH } from '../config';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function getJson<T>(
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const url = new URL(path, API_BASE_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (body && typeof body === 'object') {
        message = body.message || body.statusMessage || message;
      }
    } catch {
      // non-JSON error body — keep the generic message
    }
    throw new ApiError(message, res.status);
  }
  // transcript-cache answers 204 (empty body) when nothing is cached.
  const text = await res.text();
  if (res.status === 204 || text === '') return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    // e.g. an HTML page served on a route that isn't deployed yet
    throw new ApiError('Unexpected response from the server.', res.status);
  }
}

export interface TranscriptCacheResponse {
  status: 'none' | 'transcript' | 'processing' | 'timecodes' | string;
  /** Cached timecodes text — present when status === 'timecodes'. */
  data?: string;
  video_title?: string | null;
}

export interface TimecodesResponse {
  /** Present on the synchronous path; absent when the job went to background. */
  timecodes?: string;
  video_title?: string | null;
  status?: string;
}

export interface TimecodesStatusResponse {
  status: 'processing' | 'done' | 'error' | string;
  timecodes?: string;
  video_title?: string | null;
}

export interface SummaryResponse {
  video_id: string;
  summary: string;
  source: 'cache' | 'generated';
}

export function getTranscriptCache(videoId: string, signal?: AbortSignal) {
  // undefined = HTTP 204: video not in the cache at all.
  return getJson<TranscriptCacheResponse | undefined>(
    '/api/transcript-cache',
    { video_id: videoId },
    signal,
  );
}

/** Fetches the transcript, falling back to the youtubei.js route — same order as the web app. */
export async function ensureTranscript(videoId: string, signal?: AbortSignal): Promise<void> {
  try {
    await getJson('/api/transcript', { video_id: videoId }, signal);
  } catch (err) {
    if (signal?.aborted) throw err;
    await getJson('/api/transcript-ytjs', { video_id: videoId }, signal);
  }
}

export function getTimecodes(videoId: string, signal?: AbortSignal) {
  return getJson<TimecodesResponse>('/api/timecodes', { video_id: videoId }, signal);
}

export function getTimecodesStatus(videoId: string, signal?: AbortSignal) {
  return getJson<TimecodesStatusResponse>('/api/timecodes-status', { video_id: videoId }, signal);
}

export function getSummary(videoId: string, signal?: AbortSignal) {
  const params: Record<string, string> = { video_id: videoId };
  if (AGENT_API_KEY) params.key = AGENT_API_KEY;
  return getJson<SummaryResponse>(SUMMARY_PATH, params, signal);
}
