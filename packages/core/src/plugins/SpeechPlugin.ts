import type { Cursor } from '../core/Cursor.js';
import type { CursorPlugin } from './CursorPlugin.js';
import { SayPlugin as SayPluginClass } from './SayPlugin.js';
import { createSpeechKey, type TTSAudio, type TTSProvider } from './tts.js';

export type SpeechMode = 'queue' | 'interrupt' | 'overlap';

interface SpeechPlayback {
  started: Promise<void>;
  finished: Promise<void>;
}

type SpeechSource =
  | { kind: 'audio'; url: string; revoke: boolean }
  | { kind: 'browser'; text: string; lang: string };

interface SpeechRequestOptions {
  speak?: boolean;
  waitUntilFinished?: boolean;
  speech?: {
    waitUntilFinished?: boolean;
    voice?: unknown;
    lang?: unknown;
    [key: string]: unknown;
  };
}

interface ActiveAudio {
  audio: HTMLAudioElement;
  finish: () => void;
}

declare module './SayPlugin.js' {
  interface SayOptions {
    speech?: {
      waitUntilFinished?: boolean;
      /** Voice for TTS providers, for this line only. */
      voice?: string;
      /** Language for this line only. */
      lang?: string;
      /** Any other option is passed to TTS providers as `options`. */
      [key: string]: any;
    };
  }
}

export interface SpeechPluginOptions {
  enabled?: boolean;
  /**
   * Controls how new speech requests interact with active narration.
   *
   * - `queue`: wait for the current narration to finish before starting the next one.
   * - `interrupt`: stop the current narration and play the newest request immediately.
   * - `overlap`: allow narration requests to play without waiting for each other.
   *
   * @default 'queue'
   */
  mode?: SpeechMode;
  /** Language of the narration, e.g. `en-US`. Sent to TTS providers and used by the browser voice. */
  lang?: string;
  /** Browser voice only. */
  rate?: number;
  /** Browser voice only. */
  pitch?: number;
  /** Volume from 0 to 1, for the browser voice and for TTS audio. */
  volume?: number;
  /** Exact browser voice name (e.g., 'Google US English'). If not provided, best voice is auto-selected. */
  voiceName?: string;
  /** Wait for the speech to finish before proceeding to the next step */
  waitUntilFinished?: boolean;
  /**
   * Where narration audio comes from. Providers are tried in order and the first audio is played,
   * e.g. `[ttsStatic('/voices'), ttsEndpoint('/api/tts')]`. Without providers the browser voice speaks.
   */
  tts?: TTSProvider | TTSProvider[];
  /** Voice name sent to TTS providers. `voiceName` picks the browser voice instead. */
  voice?: string;
  /**
   * What to do when no TTS provider returns audio: `'browser'` speaks with the browser's voice,
   * `false` stays silent.
   *
   * @default 'browser'
   */
  fallback?: 'browser' | false;
  /**
   * How long to wait for TTS providers, in milliseconds, before using the fallback.
   *
   * @default 15000
   */
  timeout?: number;
}

type ResolvedSpeechOptions = Required<
  Omit<SpeechPluginOptions, 'tts' | 'voice' | 'enabled' | 'fallback' | 'timeout'>
> & {
  enabled: boolean;
  voice?: string;
  fallback: 'browser' | false;
  timeout: number;
};

const LOADING_CLASS = 'cursor-js-tts-loading';

/** How long the browser gets to load its voices. Some systems have none and never say so. */
const VOICES_TIMEOUT_MS = 2000;

/** The voice for exactly this language and region, else for the language, else any. */
function findVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice {
  const normalize = (tag: string) => tag.toLowerCase().replace(/_/g, '-'); // `en_US` on Android
  const languageOf = (tag: string) => normalize(tag).split('-')[0];

  return (
    voices.find((voice) => normalize(voice.lang) === normalize(lang)) ??
    voices.find((voice) => languageOf(voice.lang) === languageOf(lang)) ??
    voices[0]
  );
}

function isResponse(value: unknown): value is Response {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Response).blob === 'function' &&
    typeof (value as Response).status === 'number'
  );
}

function isBlob(value: unknown): value is Blob {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Blob).arrayBuffer === 'function' &&
    typeof (value as Blob).size === 'number' &&
    typeof (value as Blob).type === 'string'
  );
}

function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return Object.prototype.toString.call(value) === '[object ArrayBuffer]';
}

function whenAborted(signal: AbortSignal): Promise<null> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(null);
      return;
    }
    signal.addEventListener('abort', () => resolve(null), { once: true });
  });
}

export class SpeechPlugin implements CursorPlugin {
  name = 'speech';
  private options: ResolvedSpeechOptions;
  private providers: TTSProvider[];
  private cursor: Cursor | null = null;
  private speechRequestedHandler:
    | ((text: string, options?: SpeechRequestOptions) => Promise<void>)
    | null = null;
  private playbackQueue: Promise<void> = Promise.resolve();
  private pendingRequests = new Set<AbortController>();
  private activeAudio = new Set<ActiveAudio>();
  /** Goes up when all lines have to end. Those from before do not start any more. */
  private round = 0;

  constructor(options: SpeechPluginOptions = {}) {
    this.options = {
      enabled: options.enabled ?? true,
      mode: options.mode ?? 'queue',
      lang: options.lang ?? 'en-US',
      rate: options.rate ?? 1,
      pitch: options.pitch ?? 1,
      volume: options.volume ?? 1,
      voiceName: options.voiceName ?? '',
      waitUntilFinished: options.waitUntilFinished ?? false,
      voice: options.voice,
      fallback: options.fallback ?? 'browser',
      timeout: options.timeout ?? 15000,
    };
    this.providers =
      options.tts === undefined
        ? []
        : Array.isArray(options.tts)
          ? [...options.tts]
          : [options.tts];
  }

  install(cursor: Cursor) {
    this.cursor = cursor;

    this.speechRequestedHandler = async (text: string, options?: SpeechRequestOptions) => {
      // A legacy GeminiTTSPlugin (from the former @cursor.js/pro) speaks on its own.
      if (cursor.getPlugin('gemini-tts')) {
        return;
      }

      await this.handleSpeechRequest(text, options);
    };

    cursor.on('speech_requested', this.speechRequestedHandler);
    cursor.on('cancel', this.silence);

    const sayPlugin = cursor.getPlugin('say');
    if (!(sayPlugin instanceof SayPluginClass)) {
      console.warn(
        '[SpeechPlugin] SayPlugin not found, but Event Emitter will still process speech_requested events.',
      );
    }
  }

  /** Speaks a line with the browser voice only, without TTS providers. */
  async speakFallback(text: string, options?: SpeechRequestOptions): Promise<void> {
    if (!this.shouldSpeak(options)) return;

    const source = { kind: 'browser', text, lang: this.languageOf(options) } as const;
    await this.awaitPlayback(this.play(source), options);
  }

  onDestroy(): void {
    if (this.cursor && this.speechRequestedHandler) {
      this.cursor.off('speech_requested', this.speechRequestedHandler);
      this.cursor.off('cancel', this.silence);
    }

    this.silence();
    this.speechRequestedHandler = null;
    this.cursor = null;
  }

  /** Ends the line that is spoken and all that wait. */
  private silence = (): void => {
    this.round++;
    this.abortPendingRequests();
    this.setLoading(false);
    this.interruptActiveSpeech();
  };

  setEnabled(enabled: boolean): void {
    this.options.enabled = enabled;
  }

  setLang(lang: string): void {
    this.options.lang = lang;
  }

  onPause(): void {
    for (const { audio } of this.activeAudio) {
      if (!audio.paused) audio.pause();
    }

    if (
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking &&
      !window.speechSynthesis.paused
    ) {
      window.speechSynthesis.pause();
    }
  }

  onResume(): void {
    for (const { audio } of this.activeAudio) {
      if (audio.paused) audio.play().catch(() => {});
    }

    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  }

  private shouldSpeak(options?: SpeechRequestOptions): boolean {
    return this.options.enabled && options?.speak !== false;
  }

  private async awaitPlayback(playback: SpeechPlayback, options?: SpeechRequestOptions) {
    const waitUntilFinished =
      options?.speech?.waitUntilFinished ??
      options?.waitUntilFinished ??
      this.options.waitUntilFinished;

    await playback.started;

    if (waitUntilFinished) {
      await playback.finished;
    }
  }

  private async handleSpeechRequest(text: string, options?: SpeechRequestOptions): Promise<void> {
    if (!this.shouldSpeak(options)) return;

    if (this.options.mode === 'interrupt') {
      this.abortPendingRequests();
    }

    const source = await this.resolveSource(text, options);
    if (!source) return;

    await this.awaitPlayback(this.play(source), options);
  }

  private async resolveSource(
    text: string,
    options?: SpeechRequestOptions,
  ): Promise<SpeechSource | null> {
    if (this.providers.length > 0) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.options.timeout);

      this.pendingRequests.add(controller);
      this.setLoading(true);

      try {
        const source = await this.requestAudio(text, options, controller.signal);

        if (source) return source;
        if (timedOut) {
          console.warn(`[SpeechPlugin] TTS providers took longer than ${this.options.timeout} ms.`);
        } else if (controller.signal.aborted) {
          return null;
        }
      } finally {
        clearTimeout(timer);
        this.pendingRequests.delete(controller);
        if (this.pendingRequests.size === 0) this.setLoading(false);
      }
    }

    return this.options.fallback === 'browser'
      ? { kind: 'browser', text, lang: this.languageOf(options) }
      : null;
  }

  /** The language of a line: its own, or the one of the plugin. */
  private languageOf(options?: SpeechRequestOptions): string {
    const lang = options?.speech?.lang;
    return typeof lang === 'string' && lang ? lang : this.options.lang;
  }

  private async requestAudio(
    text: string,
    options: SpeechRequestOptions | undefined,
    signal: AbortSignal,
  ): Promise<SpeechSource | null> {
    const {
      waitUntilFinished: _waitUntilFinished,
      voice,
      lang: _lang,
      ...lineOptions
    } = options?.speech ?? {};
    const request = {
      text,
      lang: this.languageOf(options),
      voice: typeof voice === 'string' && voice ? voice : this.options.voice,
      options: lineOptions,
    };
    const key = await createSpeechKey(request).catch(() => '');
    const aborted = whenAborted(signal);

    for (const provider of this.providers) {
      if (signal.aborted) return null;

      try {
        const audio = await Promise.race([provider({ ...request, key, signal }), aborted]);
        if (signal.aborted) return null;

        const source = await this.toAudioSource(audio);
        if (source) return source;
      } catch (error) {
        if (signal.aborted) return null;
        console.warn('[SpeechPlugin] A TTS provider failed; trying the next source.', error);
      }
    }

    return null;
  }

  private async toAudioSource(audio: TTSAudio | null | undefined): Promise<SpeechSource | null> {
    if (!audio) return null;

    if (typeof audio === 'string') {
      return { kind: 'audio', url: audio, revoke: false };
    }

    if (isResponse(audio)) {
      return audio.ok ? this.toAudioSource(await audio.blob()) : null;
    }

    const blob = isBlob(audio) ? audio : isArrayBuffer(audio) ? new Blob([audio]) : null;
    if (!blob || blob.size === 0) return null;

    if (typeof URL.createObjectURL !== 'function') {
      console.warn(
        '[SpeechPlugin] URL.createObjectURL is unavailable, so audio bytes cannot play.',
      );
      return null;
    }

    return { kind: 'audio', url: URL.createObjectURL(blob), revoke: true };
  }

  private play(source: SpeechSource): SpeechPlayback {
    if (this.options.mode === 'queue') {
      return this.enqueue(source);
    }

    if (this.options.mode === 'interrupt') {
      this.interruptActiveSpeech();
    }

    const finished = this.playSource(source, this.round);
    finished.catch((e) => console.error('[SpeechPlugin]', e));

    return {
      started: Promise.resolve(),
      finished,
    };
  }

  private enqueue(source: SpeechSource): SpeechPlayback {
    const previousPlayback = this.playbackQueue.catch(() => {});
    const { round } = this;
    let resolveStarted: () => void = () => {};
    const started = new Promise<void>((resolve) => {
      resolveStarted = resolve;
    });

    const currentPlayback = previousPlayback.then(() => {
      resolveStarted();
      return this.playSource(source, round);
    });

    this.playbackQueue = currentPlayback.catch(() => {});
    currentPlayback.catch((e) => console.error('[SpeechPlugin]', e));

    return {
      started,
      finished: currentPlayback,
    };
  }

  private playSource(source: SpeechSource, round: number): Promise<void> {
    if (round !== this.round) {
      if (source.kind === 'audio' && source.revoke) URL.revokeObjectURL(source.url);
      return Promise.resolve();
    }

    return source.kind === 'browser'
      ? this.speak(source.text, source.lang)
      : this.playAudio(source.url, source.revoke);
  }

  private playAudio(url: string, revoke: boolean): Promise<void> {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      audio.volume = this.options.volume;

      let settled = false;
      const entry: ActiveAudio = { audio, finish: () => settle() };
      const settle = (error?: unknown) => {
        if (settled) return;
        settled = true;
        this.activeAudio.delete(entry);
        if (revoke) URL.revokeObjectURL(url);
        if (error !== undefined) console.warn('[SpeechPlugin] Audio playback failed.', error);
        resolve();
      };

      this.activeAudio.add(entry);
      audio.onended = () => settle();
      audio.onerror = (event) => settle(event);
      audio.play().catch((error: unknown) => settle(error));
    });
  }

  private interruptActiveSpeech() {
    this.playbackQueue = Promise.resolve();
    this.stopActiveAudio();

    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
    }
  }

  private stopActiveAudio() {
    for (const entry of [...this.activeAudio]) {
      entry.audio.pause();
      entry.finish();
    }
  }

  private abortPendingRequests() {
    for (const controller of this.pendingRequests) {
      controller.abort();
    }
    this.pendingRequests.clear();
  }

  private setLoading(loading: boolean) {
    this.cursor?.cursor?.el?.classList.toggle(LOADING_CLASS, loading);
  }

  private async speak(text: string, lang: string): Promise<void> {
    if (!('speechSynthesis' in window)) {
      console.warn('[SpeechPlugin] Web Speech API not supported in this browser.');
      return;
    }

    const { round } = this;
    const voices = await this.loadVoices();
    if (round !== this.round) return;
    if (voices.length === 0) {
      console.warn('[SpeechPlugin] This browser has no voices, so the line is not spoken.');
      return;
    }

    const { voiceName, rate, pitch, volume } = this.options;
    const voice = voiceName
      ? voices.find(({ name }) => name === voiceName)
      : findVoice(voices, lang);
    const utterance = new SpeechSynthesisUtterance(text);

    if (voice) {
      utterance.voice = voice;
      console.debug(`[SpeechPlugin] Using voice: "${voice.name}" (${voice.lang})`);
    } else {
      console.warn(`[SpeechPlugin] There is no voice "${voiceName}", so the default speaks.`);
    }
    Object.assign(utterance, { lang, rate, pitch, volume });

    await new Promise<void>((resolve) => {
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      speechSynthesis.speak(utterance);
    });
  }

  /** The voices of the browser. Some browsers load them late. */
  private loadVoices(): Promise<SpeechSynthesisVoice[]> {
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        speechSynthesis.removeEventListener?.('voiceschanged', check);
        resolve(speechSynthesis.getVoices());
      };
      const check = () => {
        if (speechSynthesis.getVoices().length > 0) finish();
      };

      const timer = setTimeout(finish, VOICES_TIMEOUT_MS);
      speechSynthesis.addEventListener?.('voiceschanged', check);
      check();
    });
  }
}
