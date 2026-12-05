import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SynthesizedAudio, TTSCache } from './types.js';

const EXTENSION_BY_TYPE: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/webm': 'webm',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
};

const TYPE_BY_EXTENSION: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

const KEY_PATTERN = /^[a-f0-9]{64}$/;

function assertKey(key: string) {
  if (!KEY_PATTERN.test(key)) {
    throw new Error(`Not a speech key: ${JSON.stringify(key).slice(0, 80)}`);
  }
}

function extensionFor(mimeType: string): string {
  const type = mimeType.split(';')[0].trim().toLowerCase();
  return EXTENSION_BY_TYPE[type] ?? 'bin';
}

/**
 * Keeps each line as `<directory>/<key>.<extension>` (`mp3`, `wav`, …). Point it at a public
 * folder, such as `public/voices`, and the same files can later be played with `ttsStatic('/voices')`.
 * Node.js only.
 */
export function fileCache(directory: string): TTSCache {
  return {
    async get(key) {
      assertKey(key);

      for (const [extension, mimeType] of Object.entries(TYPE_BY_EXTENSION)) {
        try {
          const file = await readFile(join(directory, `${key}.${extension}`));
          return { audio: new Uint8Array(file), mimeType } satisfies SynthesizedAudio;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }

      return undefined;
    },

    async set(key, audio) {
      assertKey(key);
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, `${key}.${extensionFor(audio.mimeType)}`), audio.audio);
    },
  };
}
