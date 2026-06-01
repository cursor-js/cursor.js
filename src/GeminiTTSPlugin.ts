import { SpeechPlugin, type Cursor } from '@cursor.js/core';

export type GeminiTTSMode = 'queue' | 'interrupt' | 'overlap';

declare module '@cursor.js/core' {
  interface SayOptions {
    geminiTts?: {
      waitUntilFinished?: boolean;
      [key: string]: unknown;
    };
  }
}

export interface GeminiTTSOptions {
  /**
   * Controls how new TTS requests interact with active narration.
   *
   * - `queue`: wait for the current narration to finish before starting the next one.
   * - `interrupt`: stop the current narration and play the newest request immediately.
   * - `overlap`: allow narration requests to play without waiting for each other.
   *
   * @default 'queue'
   */
  mode?: GeminiTTSMode;
  prompt?: string;
  speaker: string;
  style: string;
  model: string;
  language: string;
  licenseKey?: string;
  apiEndpoint?: string;
  cdnBaseUrl?: string;
  /** Wait for the speech to finish before proceeding to the next step. (default: false) */
  waitUntilFinished?: boolean;
}

interface SpeechRequestOptions {
  waitUntilFinished?: boolean;
  geminiTts?: {
    waitUntilFinished?: boolean;
  };
}

interface TTSPlayback {
  started: Promise<void>;
  finished: Promise<void>;
}

interface TTSHashPayload {
  prompt: string;
  text: string;
  speaker: string;
  language: string;
  style: string;
  model: string;
}

export class GeminiTTSPlugin {
  private static readonly CDN_POLL_ATTEMPTS = 5;
  private static readonly CDN_POLL_DELAY_MS = 250;
  name = 'gemini-tts';
  private options: Required<Omit<GeminiTTSOptions, 'licenseKey' | 'prompt'>> & {
    licenseKey?: string;
    prompt?: string;
  };
  private cursor: Cursor | null = null;
  private currentAudioElement: HTMLAudioElement | null = null;
  private finishCurrentAudio: (() => void) | null = null;
  private playbackQueue: Promise<void> = Promise.resolve();
  private speechRequestedHandler:
    | ((text: string, options?: SpeechRequestOptions) => Promise<void>)
    | null = null;

  private static readonly NOTICE_CONFIG = {
    'missing-license': {
      href: 'https://www.cursorjs.com/docs/plugins/geminitts#license-key',
      label: 'Gemini TTS license key required. Open the setup guide.',
    },
    'voice-approval': {
      href: 'https://www.cursorjs.com/dashboard/gemini-tts#voice-approval',
      label: 'Gemini TTS voice approval required. Open the dashboard.',
    },
  } as const;

  constructor(options: GeminiTTSOptions) {
    const apiEndpoint =
      options.apiEndpoint ??
      (typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? 'http://localhost:3000/api/tts'
        : 'https://www.cursorjs.com/api/tts');

    this.options = {
      mode: 'queue',
      waitUntilFinished: false,
      apiEndpoint,
      cdnBaseUrl: 'https://cdn.cursorjs.com/voices',
      ...options,
    };
  }

  install(cursor: Cursor) {
    this.cursor = cursor;
    this.speechRequestedHandler = async (text: string, options?: SpeechRequestOptions) => {
      this.showLoadingIndicator(cursor);

      try {
        const url = await this.fetchAudio(text, options);
        this.hideLoadingIndicator(cursor);

        if (!url) return;

        const playback = this.play(url);
        const waitUntilFinished =
          options?.geminiTts?.waitUntilFinished ??
          options?.waitUntilFinished ??
          this.options.waitUntilFinished;

        await playback.started;

        if (waitUntilFinished) {
          await playback.finished;
        }
      } catch (error) {
        console.error('Gemini TTS error:', error);
        this.hideLoadingIndicator(cursor);
      }
    };

    cursor.on('speech_requested', this.speechRequestedHandler);
  }

  private async fetchAudio(text: string, options?: SpeechRequestOptions): Promise<string> {
    const payload = this.createHashPayload(text);
    const hash = await GeminiTTSPlugin.createHash(payload);
    const cdnUrl = `${this.options.cdnBaseUrl.replace(/\/$/, '')}/${hash}.wav`;

    if (await this.audioExists(cdnUrl)) {
      return cdnUrl;
    }

    this.showNotice('voice-approval');

    if (!this.options.licenseKey) {
      this.showNotice('missing-license');
      await this.speakWithFallback(text, options);
      return '';
    }

    const response = await fetch(this.options.apiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        hash,
        licenseKey: this.options.licenseKey,
      }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    const data: unknown = await response.json();
    if (GeminiTTSPlugin.isTTSPendingResponse(data)) {
      return '';
    }

    if (GeminiTTSPlugin.isTTSResponse(data)) {
      await this.waitForAudioAvailability(data.url);
      return this.withCacheBypass(data.url);
    }

    await this.waitForAudioAvailability(cdnUrl);
    return this.withCacheBypass(cdnUrl);
  }

  private async speakWithFallback(text: string, options?: SpeechRequestOptions): Promise<void> {
    const speechPlugin = this.cursor?.getPlugin('speech');

    if (speechPlugin instanceof SpeechPlugin) {
      await speechPlugin.speakFallback(text, options);
    }
  }

  private showNotice(type: keyof typeof GeminiTTSPlugin.NOTICE_CONFIG) {
    if (typeof document === 'undefined') return;

    const id = `cursor-js-gemini-tts-${type}`;
    if (document.getElementById(id)) return;

    const config = GeminiTTSPlugin.NOTICE_CONFIG[type];
    const containerId = 'cursor-js-gemini-tts-notices';
    let container = document.getElementById(containerId);

    if (!container) {
      container = document.createElement('div');
      container.id = containerId;
      container.setAttribute('role', 'status');
      container.setAttribute('aria-live', 'polite');
      container.style.position = 'fixed';
      container.style.right = '20px';
      container.style.bottom = '20px';
      container.style.zIndex = '2147483647';
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.alignItems = 'flex-end';
      container.style.gap = '8px';
      container.style.fontFamily = 'system-ui, sans-serif';

      const panel = document.createElement('div');
      panel.id = 'cursor-js-gemini-tts-notice-panel';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Gemini TTS notifications');
      panel.style.display = 'none';
      panel.style.width = 'min(360px, calc(100vw - 40px))';
      panel.style.overflow = 'hidden';
      panel.style.border = '1px solid #f59e0b';
      panel.style.borderRadius = '8px';
      panel.style.background = '#fffbeb';
      panel.style.boxShadow = '0 10px 24px rgba(0, 0, 0, 0.16)';

      const toggle = document.createElement('button');
      toggle.id = 'cursor-js-gemini-tts-notice-toggle';
      toggle.type = 'button';
      toggle.title = 'Open Gemini TTS notifications';
      toggle.setAttribute('aria-label', 'Open Gemini TTS notifications');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', panel.id);
      toggle.textContent = '!';
      toggle.style.display = 'flex';
      toggle.style.width = '42px';
      toggle.style.height = '42px';
      toggle.style.cursor = 'pointer';
      toggle.style.alignItems = 'center';
      toggle.style.justifyContent = 'center';
      toggle.style.border = '1px solid #f59e0b';
      toggle.style.borderRadius = '9999px';
      toggle.style.background = '#fffbeb';
      toggle.style.color = '#92400e';
      toggle.style.fontSize = '20px';
      toggle.style.fontWeight = '700';
      toggle.style.boxShadow = '0 6px 18px rgba(0, 0, 0, 0.16)';

      toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        const nextExpanded = !expanded;
        toggle.setAttribute('aria-expanded', String(nextExpanded));
        toggle.title = nextExpanded
          ? 'Close Gemini TTS notifications'
          : 'Open Gemini TTS notifications';
        toggle.setAttribute('aria-label', toggle.title);
        panel.style.display = nextExpanded ? 'block' : 'none';
      });

      container.append(panel, toggle);
      document.body.appendChild(container);
    }

    const panel = document.getElementById('cursor-js-gemini-tts-notice-panel');
    if (!panel) return;

    const notice = document.createElement('a');
    notice.id = id;
    notice.href = config.href;
    notice.target = '_blank';
    notice.rel = 'noreferrer';
    notice.title = config.label;
    notice.setAttribute('aria-label', config.label);
    notice.style.display = 'flex';
    notice.style.alignItems = 'center';
    notice.style.gap = '10px';
    notice.style.padding = '12px 14px';
    notice.style.color = '#92400e';
    notice.style.fontSize = '14px';
    notice.style.fontWeight = '600';
    notice.style.lineHeight = '1.4';
    notice.style.textDecoration = 'none';

    const icon = document.createElement('span');
    icon.textContent = '!';
    icon.style.display = 'flex';
    icon.style.width = '22px';
    icon.style.height = '22px';
    icon.style.flex = '0 0 auto';
    icon.style.alignItems = 'center';
    icon.style.justifyContent = 'center';
    icon.style.border = '1px solid #f59e0b';
    icon.style.borderRadius = '9999px';
    icon.style.fontSize = '14px';
    icon.style.fontWeight = '700';

    const text = document.createElement('span');
    text.textContent = config.label;

    notice.append(icon, text);

    if (panel.childElementCount > 0) {
      notice.style.borderTop = '1px solid #fde68a';
    }

    panel.appendChild(notice);
  }

  private createHashPayload(text: string): TTSHashPayload {
    return {
      prompt: this.options.prompt ?? this.options.style,
      text,
      speaker: this.options.speaker,
      language: this.options.language,
      style: this.options.style,
      model: this.options.model,
    };
  }

  private async audioExists(url: string): Promise<boolean> {
    try {
      const response = await fetch(this.withCacheBypass(url), {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Range: 'bytes=0-0',
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  private async waitForAudioAvailability(url: string): Promise<void> {
    for (let attempt = 0; attempt < GeminiTTSPlugin.CDN_POLL_ATTEMPTS; attempt++) {
      if (await this.audioExists(url)) {
        return;
      }

      if (attempt < GeminiTTSPlugin.CDN_POLL_ATTEMPTS - 1) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, GeminiTTSPlugin.CDN_POLL_DELAY_MS);
        });
      }
    }
  }

  private static async createHash(payload: TTSHashPayload): Promise<string> {
    const serializedPayload = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(serializedPayload);
    const digest = await crypto.subtle.digest('SHA-1', bytes);

    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  private static isTTSResponse(value: unknown): value is { url: string } {
    return (
      typeof value === 'object' && value !== null && 'url' in value && typeof value.url === 'string'
    );
  }

  private static isTTSPendingResponse(value: unknown): value is { status: 'pending' } {
    return (
      typeof value === 'object' && value !== null && 'status' in value && value.status === 'pending'
    );
  }

  private withCacheBypass(url: string): string {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}t=${Date.now()}`;
  }

  private play(url: string): TTSPlayback {
    if (this.options.mode === 'queue') {
      return this.enqueueAudio(url);
    }

    if (this.options.mode === 'interrupt') {
      this.interruptActiveAudio();
    }

    const finished = this.playAudio(url);
    finished.catch((error) => console.error('[GeminiTTSPlugin]', error));

    return {
      started: Promise.resolve(),
      finished,
    };
  }

  private enqueueAudio(url: string): TTSPlayback {
    const previousPlayback = this.playbackQueue.catch(() => {});
    let resolveStarted: () => void = () => {};
    const started = new Promise<void>((resolve) => {
      resolveStarted = resolve;
    });

    const currentPlayback = previousPlayback.then(() => {
      resolveStarted();
      return this.playAudio(url);
    });

    this.playbackQueue = currentPlayback.catch(() => {});
    currentPlayback.catch((error) => console.error('[GeminiTTSPlugin]', error));

    return {
      started,
      finished: currentPlayback,
    };
  }

  private interruptActiveAudio() {
    this.playbackQueue = Promise.resolve();

    if (this.currentAudioElement) {
      this.currentAudioElement.pause();
      this.currentAudioElement = null;
    }

    this.finishCurrentAudio?.();
    this.finishCurrentAudio = null;
  }

  private playAudio(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      this.currentAudioElement = audio;

      const finish = () => {
        if (this.currentAudioElement === audio) {
          this.currentAudioElement = null;
        }

        if (this.finishCurrentAudio === finish) {
          this.finishCurrentAudio = null;
        }

        resolve();
      };

      this.finishCurrentAudio = finish;

      audio.onended = () => {
        finish();
      };
      audio.onerror = (event) => {
        if (this.currentAudioElement === audio) {
          this.currentAudioElement = null;
        }

        if (this.finishCurrentAudio === finish) {
          this.finishCurrentAudio = null;
        }

        reject(event);
      };
      audio.play().catch(reject);
    });
  }

  onPause() {
    if (this.currentAudioElement && !this.currentAudioElement.paused) {
      this.currentAudioElement.pause();
    }
  }

  onResume() {
    if (this.currentAudioElement && this.currentAudioElement.paused) {
      this.currentAudioElement.play().catch(() => {});
    }
  }

  onDestroy() {
    if (this.cursor && this.speechRequestedHandler) {
      this.cursor.off('speech_requested', this.speechRequestedHandler);
    }

    this.currentAudioElement?.pause();
    this.finishCurrentAudio?.();
    this.currentAudioElement = null;
    this.finishCurrentAudio = null;
    this.playbackQueue = Promise.resolve();
    this.speechRequestedHandler = null;
    this.cursor = null;

    if (typeof document !== 'undefined') {
      document.getElementById('cursor-js-gemini-tts-notices')?.remove();
    }
  }

  private showLoadingIndicator(cursor: Cursor) {
    if (cursor && cursor.cursor && cursor.cursor.el) {
      cursor.cursor.el.classList.add('cursor-js-tts-loading');
    }
  }

  private hideLoadingIndicator(cursor: Cursor) {
    if (cursor && cursor.cursor && cursor.cursor.el) {
      cursor.cursor.el.classList.remove('cursor-js-tts-loading');
    }
  }
}
