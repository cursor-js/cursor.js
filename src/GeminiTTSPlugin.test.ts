import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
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
    vi.restoreAllMocks();
  });

  it('should be installed on cursor', () => {
    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US',
    });
    cursor.use(plugin);
    expect(plugin.name).toBe('gemini-tts');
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
      expect.stringMatching(/^https:\/\/cdn\.cursorjs\.com\/voices\/[a-f0-9]{40}\.wav$/),
      expect.objectContaining({ method: 'HEAD' }),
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
    });
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello tests', { waitUntilFinished: true });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/tts'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.stringContaining('"hash"'),
      }),
    );
  });
});
