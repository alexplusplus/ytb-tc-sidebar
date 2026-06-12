# CLAUDE.md

Chrome extension (Manifest V3) that opens YouTube videos in Chrome's side panel
with an AI summary and clickable timestamps. Client of the YTB_Time_Coder backend
(`https://timecoder.netlify.app`). Spec: Linear issue X-17 (implementation plan in
the issue's first comment).

## Commands

- `npm run build` — production build to `dist/` (the unpacked extension)
- `npm run typecheck` — `vue-tsc --noEmit`
- `npm run dev` — vite dev server; open `/sidepanel.html?v=<videoId>` to preview
  outside Chrome (chrome.* APIs are guarded; API calls may hit CORS in this mode)
- `npm run icons` — regenerate `public/icons/*.png` (pure-Node PNG writer)

## Stack

Vue 3 `<script setup>` + TypeScript + Vite + Tailwind 3. No crxjs — plain Vite with
two rollup inputs (`sidepanel.html`, `src/background.ts`); `vite.config.ts` pins the
service worker output to `dist/background.js` because `manifest.json` references it
by name. `public/` (manifest, icons) is copied into `dist/` verbatim.

## Architecture

- `src/background.ts` — registers the “Open video in sidebar” context menu for
  YouTube link patterns. On click: `chrome.sidePanel.open()` **synchronously**
  (user-gesture requirement), then writes `{ videoId, ts }` to
  `chrome.storage.session`. `ts` forces a change event for repeat clicks.
- `src/App.vue` — reads `storage.session` on mount + `onChanged` listener;
  `loadKey` (= `ts`) keys `VideoSection` so the player remounts and autoplays
  from 00:00 on every context-menu click.
- `src/composables/useVideo.ts` — orchestration ported from the web app's
  `useTimeCoder.ts`: `/api/transcript-cache` → (`/api/transcript` →
  `/api/transcript-ytjs` fallback) → summary and timecodes **in parallel**;
  timecodes falls back to polling `/api/timecodes-status` every 3 s, 200 polls max.
  Cancellation: run token + AbortController; per-section Retry re-uses the current
  token. Summary/timestamps each have independent `state/error`.
- `src/lib/player.ts` — drives the `youtube.com/embed` iframe via the IFrame-API
  postMessage protocol. Remote scripts (the official `iframe_api`) are forbidden
  by MV3 extension-page CSP, so do NOT add a `<script src=https://...>` anywhere.
  Title arrives via `infoDelivery.videoData.title`; embed errors (101/150 = no
  embedding allowed) surface as a notice with an “Open on YouTube” link.
- `src/config.ts` — `API_BASE_URL`, `SUMMARY_PATH` (`/api/agent/summary`, from
  YTB_Time_Coder PR #9), optional `AGENT_API_KEY`.

## Backend API contract (verified against the live deployment)

- `GET /api/transcript-cache?video_id=` → `{status: 'transcript'|'processing'|'timecodes', data?, video_title?}`
  (`data` = timecodes text when status is `timecodes`). **Uncached video → HTTP 204
  with an empty body** — `getJson` maps that to `undefined`; never `res.json()` it.
- YouTube embeds: never pass `origin=` to `/embed` from an extension page —
  `chrome-extension://` origins make the player fail to initialize.
- YouTube embed error **153** = missing Referer (extension pages never send one).
  Fixed by a `declarativeNetRequest` dynamic rule in `background.ts` that sets a
  Referer on `sub_frame` requests to `www.youtube.com` initiated by this extension
  (`initiatorDomains: [chrome.runtime.id]`); requires the
  `declarativeNetRequestWithHostAccess` permission + `https://www.youtube.com/*`
  host permission. Do not remove either when touching the manifest.
  The Referer value must be a fully-qualified HTTPS URL identifying the client;
  `https://www.youtube.com/` itself is rejected with error **152** — use the
  companion web app origin (`https://timecoder.netlify.app/`).
- `GET /api/transcript?video_id=` — throws on failure → fall back to `GET /api/transcript-ytjs`
- `GET /api/timecodes?video_id=` → `{timecodes, video_title}` (sync) or `{status:'processing'}` (background job)
- `GET /api/timecodes-status?video_id=` → `{status:'processing'|'done'|'error', timecodes?, video_title?}`
- `GET /api/agent/summary?video_id=[&key=]` → `{video_id, summary, source:'cache'|'generated'}`;
  404 = no transcript yet, 502 = empty LLM response (retryable)
- Timecodes text: one `MM:SS label` (or `H:MM:SS label`) per line. Error bodies are
  Nuxt errors; read `message`/`statusMessage`. `video_title` can be `null` — the UI
  prefers the player title anyway.
- CORS: not needed — the extension page has `host_permissions` for the API origin.

## Conventions

- Design tokens mirror the web app's light theme (see `tailwind.config.js`):
  primary `#0057be`, surface `#f3f7fb`, cards `bg-surface-container-lowest
  rounded-xl shadow-ambient`, `.skeleton` shimmer. Keep new UI consistent with it.
- Summary markdown is rendered with `marked` and sanitized with `DOMPurify`
  before `v-html` — never render API text unsanitized.
- No auth, no analytics, English chrome labels (content arrives in the video's language).
