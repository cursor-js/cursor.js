import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor, SpeechPlugin } from '@cursor.js/core';
import { GeminiTTSPlugin } from './GeminiTTSPlugin';

describe('GeminiTTSPlugin', () => {
  let cursor: Cursor;

  beforeEach(() => {
    cursor = new Cursor();
    document.body.innerHTML = '';

    // Mock Audio
    globalThis.Audio = class {
      public src: string;
      public onended: (() => void) | null = null;
      public onerror: ((e: Event | string) => void) | null = null;
      public paused = true;

      constructor(src: string) {
        this.src = src;
      }
      play() {
        this.paused = false;
        // Simulate immediate ending for tests
        setTimeout(() => {
          this.paused = true;
          this.onended?.();
        }, 10);
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    } as typeof Audio;
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should be installed on cursor', () => {
    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
      licenseKey: 'test-license-key',
    });
    cursor.use(plugin);
    expect(plugin.name).toBe('gemini-tts');
  });

  it('queues TTS playback by default', async () => {
    const audioInstances: Array<{
      src: string;
      paused: boolean;
      onended: (() => void) | null;
      onerror: ((e: Event | string) => void) | null;
      play: () => Promise<void>;
      pause: () => void;
    }> = [];

    globalThis.Audio = class {
      public src: string;
      public onended: (() => void) | null = null;
      public onerror: ((e: Event | string) => void) | null = null;
      public paused = true;

      constructor(src: string) {
        this.src = src;
        audioInstances.push(this);
      }

      play() {
        this.paused = false;
        return Promise.resolve();
      }

      pause() {
        this.paused = true;
      }
    } as typeof Audio;

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
    }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
      licenseKey: 'test-license-key',
    });
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'first line');
    expect(audioInstances).toHaveLength(1);
    expect(audioInstances[0].paused).toBe(false);

    let secondStarted = false;
    const secondEmit = cursor.emitAsync('speech_requested', 'second line').then(() => {
      secondStarted = true;
    });

    await Promise.resolve();

    expect(secondStarted).toBe(false);
    expect(audioInstances).toHaveLength(1);

    audioInstances[0].paused = true;
    audioInstances[0].onended?.();
    await secondEmit;

    expect(secondStarted).toBe(true);
    expect(audioInstances).toHaveLength(2);
    expect(audioInstances[1].paused).toBe(false);
  });

  it('can interrupt active TTS playback when configured', async () => {
    const audioInstances: Array<{
      src: string;
      paused: boolean;
      onended: (() => void) | null;
      onerror: ((e: Event | string) => void) | null;
      play: () => Promise<void>;
      pause: () => void;
    }> = [];

    globalThis.Audio = class {
      public src: string;
      public onended: (() => void) | null = null;
      public onerror: ((e: Event | string) => void) | null = null;
      public paused = true;

      constructor(src: string) {
        this.src = src;
        audioInstances.push(this);
      }

      play() {
        this.paused = false;
        return Promise.resolve();
      }

      pause() {
        this.paused = true;
      }
    } as typeof Audio;

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
    }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      mode: 'interrupt',
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
    });
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'first line');
    await cursor.emitAsync('speech_requested', 'second line');

    expect(audioInstances).toHaveLength(2);
    expect(audioInstances[0].paused).toBe(true);
    expect(audioInstances[1].paused).toBe(false);
  });

  it('should play cached audio directly from the CDN when it exists', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
    }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
    });
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello tests', { waitUntilFinished: true });

    expect(globalThis.fetch).toHaveBeenCalledOnce();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/cdn\.cursorjs\.com\/voices\/[a-f0-9]{40}\.wav\?t=\d+$/),
      expect.objectContaining({
        method: 'GET',
        cache: 'no-store',
        headers: { Range: 'bytes=0-0' },
      }),
    );
  });

  it('should request the API when CDN audio is missing', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          url: 'https://cdn.cursorjs.com/voices/generated.wav',
        }),
      }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
      licenseKey: 'test-license-key',
    });
    cursor.use(plugin);

    const playSpy = vi.spyOn(globalThis.Audio.prototype, 'play');
    await cursor.emitAsync('speech_requested', 'Hello tests', { waitUntilFinished: true });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/tts'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.stringContaining('"licenseKey":"test-license-key"'),
      }),
    );
    expect(playSpy).toHaveBeenCalledOnce();
    expect((playSpy.mock.instances[0] as { src: string }).src).toMatch(
      /^https:\/\/cdn\.cursorjs\.com\/voices\/generated\.wav\?t=\d+$/,
    );
  });

  it('falls back to SpeechPlugin when CDN audio and the license key are missing', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }) as typeof fetch;

    const speechPlugin = new SpeechPlugin();
    const fallbackSpy = vi.spyOn(speechPlugin, 'speakFallback').mockResolvedValue(undefined);
    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
    });
    cursor.use(speechPlugin);
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello fallback');

    expect(globalThis.fetch).toHaveBeenCalledOnce();
    expect(fallbackSpy).toHaveBeenCalledWith('Hello fallback', undefined);
    expect(document.getElementById('cursor-js-gemini-tts-missing-license')).not.toBeNull();
    expect(document.getElementById('cursor-js-gemini-tts-voice-approval')).not.toBeNull();
    const panel = document.getElementById('cursor-js-gemini-tts-notice-panel');
    const toggle = document.getElementById('cursor-js-gemini-tts-notice-toggle');
    expect(panel?.children).toHaveLength(2);
    expect(document.getElementById('cursor-js-gemini-tts-missing-license')?.style.borderTop).toBe(
      '1px solid rgb(253, 230, 138)',
    );
    expect(panel?.style.display).toBe('none');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');

    toggle?.click();
    expect(panel?.style.display).toBe('block');
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');

    toggle?.click();
    expect(panel?.style.display).toBe('none');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
  });

  it('waits for dashboard approval when the API queues an uncached voice', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({
        ok: true,
        status: 202,
        json: async () => ({ hash: 'queued-hash', status: 'pending' }),
      }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
      licenseKey: 'test-license-key',
    });
    cursor.use(plugin);

    const playSpy = vi.spyOn(globalThis.Audio.prototype, 'play');
    await cursor.emitAsync('speech_requested', 'Approve this voice');

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    expect(playSpy).not.toHaveBeenCalled();
    expect(document.getElementById('cursor-js-gemini-tts-voice-approval')).not.toBeNull();
  });

  it('should wait for generated audio to become available before playing it', async () => {
    const generatedUrl = 'https://cdn.cursorjs.com/voices/generated.wav';
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ url: generatedUrl }),
      })
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
      licenseKey: 'test-license-key',
    });
    cursor.use(plugin);

    const playSpy = vi.spyOn(globalThis.Audio.prototype, 'play');
    await cursor.emitAsync('speech_requested', 'Hello tests');

    expect(globalThis.fetch).toHaveBeenNthCalledWith(
      3,
      expect.stringMatching(/^https:\/\/cdn\.cursorjs\.com\/voices\/generated\.wav\?t=\d+$/),
      expect.objectContaining({
        method: 'GET',
        cache: 'no-store',
        headers: { Range: 'bytes=0-0' },
      }),
    );
    expect(playSpy).toHaveBeenCalledOnce();
  });

  it('removes the speech_requested listener when destroyed', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
    }) as typeof fetch;

    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
    });
    cursor.use(plugin);

    const playSpy = vi.spyOn(globalThis.Audio.prototype, 'play');
    await cursor.emitAsync('speech_requested', 'Hello tests', { waitUntilFinished: true });
    expect(playSpy).toHaveBeenCalledOnce();

    cursor.removePlugin('gemini-tts');
    await cursor.emitAsync('speech_requested', 'Hello tests', { waitUntilFinished: true });

    expect(playSpy).toHaveBeenCalledOnce();
  });
});
