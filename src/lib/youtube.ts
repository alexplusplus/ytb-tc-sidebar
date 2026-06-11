/**
 * Video ID extractor — same regex as the web app's useTimeCoder.ts,
 * extended with /shorts/ links for the context-menu targets.
 */
const VIDEO_ID_RE = /(?:v=|youtu\.be\/|youtube\.com\/(?:live|shorts)\/)([a-zA-Z0-9_-]+)/;

export function extractVideoId(url: string): string | null {
  const match = url.match(VIDEO_ID_RE);
  return match ? match[1] : null;
}

export interface TimecodeEntry {
  time: string;
  label: string;
  /** Parsed offset in seconds, or null when `time` is not a valid timestamp. */
  seconds: number | null;
}

/**
 * Parses the timecodes text returned by the backend ("MM:SS label" or
 * "H:MM:SS label", one entry per line) — same line format the web app parses.
 */
export function parseTimecodes(text: string): TimecodeEntry[] {
  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const trimmed = line.trim();
      const space = trimmed.indexOf(' ');
      const time = space === -1 ? trimmed : trimmed.slice(0, space).trim();
      const label = space === -1 ? '' : trimmed.slice(space + 1).trim();
      return { time, label, seconds: parseTimestamp(time) };
    });
}

/** "MM:SS" or "H:MM:SS" → seconds; null when the string is not a timestamp. */
export function parseTimestamp(time: string): number | null {
  const parts = time.split(':');
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  const nums = parts.map(Number);
  return parts.length === 2
    ? nums[0] * 60 + nums[1]
    : nums[0] * 3600 + nums[1] * 60 + nums[2];
}
