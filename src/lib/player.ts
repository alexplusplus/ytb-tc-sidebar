/**
 * Minimal wrapper around the YouTube embed's postMessage widget protocol.
 *
 * MV3 extension pages cannot load remote scripts (CSP), so the official
 * IFrame Player API script is off the table. The embed itself, however,
 * speaks the same JSON postMessage protocol the API script uses under the
 * hood: send {event:'listening'} to start receiving infoDelivery events
 * (which include videoData.title) and {event:'command'} to control playback.
 */

const YT_ORIGIN = 'https://www.youtube.com';

export function buildEmbedUrl(videoId: string): string {
  // No `origin` param: the side panel's origin is chrome-extension://… which
  // YouTube rejects as a web origin and the player then fails to initialize.
  // Inbound messages are validated by event.origin/event.source instead.
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: '1',
    playsinline: '1',
    rel: '0',
  });
  return `${YT_ORIGIN}/embed/${videoId}?${params}`;
}

/** Player error codes → user-facing messages (codes per the IFrame API docs). */
export const EMBED_ERROR_MESSAGES: Record<number, string> = {
  2: 'Invalid video ID.',
  5: 'This video cannot be played in the embedded player.',
  100: 'This video was not found or is private.',
  101: 'The video owner does not allow embedded playback.',
  150: 'The video owner does not allow embedded playback.',
  // 152/153 = YouTube rejected the embed's client identity (Referer). The
  // extension's declarativeNetRequest rule (see background.ts) sets a valid
  // one; seeing these means the rule didn't apply or its value was rejected —
  // reload the extension at chrome://extensions.
  152: 'YouTube rejected the embedded player identity. Try reloading the extension.',
  153: 'YouTube blocked playback (missing embed identification). Try reloading the extension.',
};

export interface PlayerCallbacks {
  onTitle?: (title: string) => void;
  onError?: (code: number) => void;
}

export class YouTubeEmbedPlayer {
  private readonly onMessage: (event: MessageEvent) => void;
  private readonly onLoad: () => void;
  private connected = false;
  private handshakeTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly iframe: HTMLIFrameElement,
    callbacks: PlayerCallbacks = {},
  ) {
    this.onMessage = (event: MessageEvent) => {
      if (event.origin !== YT_ORIGIN || event.source !== this.iframe.contentWindow) return;
      let data: unknown;
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!data || typeof data !== 'object') return;
      this.connected = true;
      this.stopHandshake();
      const msg = data as { event?: string; info?: { videoData?: { title?: string } } | number };
      if (msg.event === 'initialDelivery' || msg.event === 'infoDelivery') {
        const title =
          typeof msg.info === 'object' ? msg.info?.videoData?.title : undefined;
        if (title) callbacks.onTitle?.(title);
      } else if (msg.event === 'onReady') {
        // Fallback kick in case the autoplay URL param was ignored.
        this.command('playVideo');
      } else if (msg.event === 'onError') {
        callbacks.onError?.(Number(msg.info));
      }
    };
    this.onLoad = () => this.startHandshake();
    window.addEventListener('message', this.onMessage);
    this.iframe.addEventListener('load', this.onLoad);
    // The iframe may already be loading; the widget ignores 'listening' sent
    // too early, so retry until the first message comes back.
    this.startHandshake();
  }

  private startHandshake(): void {
    this.stopHandshake();
    let attempts = 0;
    const hello = () => this.post({ event: 'listening', id: 1, channel: 'widget' });
    hello();
    this.handshakeTimer = setInterval(() => {
      if (this.connected || ++attempts > 20) return this.stopHandshake();
      hello();
    }, 300);
  }

  private stopHandshake(): void {
    if (this.handshakeTimer !== undefined) {
      clearInterval(this.handshakeTimer);
      this.handshakeTimer = undefined;
    }
  }

  private post(message: object): void {
    this.iframe.contentWindow?.postMessage(JSON.stringify(message), YT_ORIGIN);
  }

  private command(func: string, args: unknown[] = []): void {
    this.post({ event: 'command', func, args, id: 1, channel: 'widget' });
  }

  /** Seeks to the given offset and starts playback (UC4: timestamp click). */
  seekTo(seconds: number): void {
    this.command('seekTo', [seconds, true]);
    this.command('playVideo');
  }

  destroy(): void {
    this.stopHandshake();
    window.removeEventListener('message', this.onMessage);
    this.iframe.removeEventListener('load', this.onLoad);
  }
}
