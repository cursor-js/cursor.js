import type { SynthesizedAudio, TTSCache } from './types.js';

export interface MemoryCacheOptions {
  /** How many lines to keep. The least recently used line is dropped first. Default: 100. */
  maxEntries?: number;
}

/** Keeps recent lines in memory, for one server process. */
export function memoryCache(options: MemoryCacheOptions = {}): TTSCache {
  const maxEntries = Math.max(1, options.maxEntries ?? 100);
  const entries = new Map<string, SynthesizedAudio>();

  return {
    async get(key) {
      const entry = entries.get(key);
      if (entry) {
        entries.delete(key);
        entries.set(key, entry);
      }
      return entry;
    },
    async set(key, audio) {
      entries.delete(key);
      entries.set(key, audio);
      while (entries.size > maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
    },
  };
}
