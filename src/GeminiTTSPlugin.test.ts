import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { GeminiTTSPlugin } from './GeminiTTSPlugin';

describe('GeminiTTSPlugin', () => {
  let cursor: Cursor;

  beforeEach(() => {
    cursor = new Cursor();
    document.body.innerHTML = '';
    
    // Mock fetch
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ url: 'blob:mock-audio-url' })
    });

    // Mock Audio
    (global as any).Audio = class {
      public src: string;
      public onended: (() => void) | null = null;
      public onerror: ((e: any) => void) | null = null;
      public paused: boolean = true;
      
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
    };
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
      language: 'en-US'
    });
    cursor.use(plugin);
    expect(plugin.name).toBe('gemini-tts');
  });

  it('should listen to speech_requested and fetch audio', async () => {
    const plugin = new GeminiTTSPlugin({
      speaker: 'pablo',
      style: 'default',
      model: 'models/gemini-1.5-pro',
      language: 'en-US'
    });
    cursor.use(plugin);

    let fetched = false;
    cursor.on('speech_requested', () => {
      // Just waiting for the event to trigger the fetch
      setTimeout(() => {
        fetched = expect(global.fetch).toHaveBeenCalled();
      }, 50);
    });

    await cursor.emitAsync('speech_requested', 'Hello tests', { waitUntilFinished: true });
    
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/tts'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    );
  });
});
