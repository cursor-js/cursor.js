import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fileCache } from './fs.js';

const KEY = '28ee321eab629265c79b44486d50270cad64ddef9129167e2486db8722a61992';

describe('fileCache', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'cursorjs-tts-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('writes <key>.<extension> so the folder can be served as static files', async () => {
    const cache = fileCache(join(directory, 'voices'));

    await cache.set(KEY, { audio: new Uint8Array([1, 2]), mimeType: 'audio/mpeg' });
    await cache.set('a'.repeat(64), {
      audio: new Uint8Array([3]),
      mimeType: 'audio/wav; rate=24000',
    });

    expect((await readdir(join(directory, 'voices'))).sort()).toEqual([
      `${KEY}.mp3`,
      `${'a'.repeat(64)}.wav`,
    ]);
    expect(new Uint8Array(await readFile(join(directory, 'voices', `${KEY}.mp3`)))).toEqual(
      new Uint8Array([1, 2]),
    );
  });

  it('reads cached lines back with their type', async () => {
    const cache = fileCache(directory);
    await cache.set(KEY, { audio: new Uint8Array([7]), mimeType: 'audio/wav' });

    const cached = await cache.get(KEY);

    expect(cached?.mimeType).toBe('audio/wav');
    expect(new Uint8Array(cached!.audio)).toEqual(new Uint8Array([7]));
    expect(await cache.get('b'.repeat(64))).toBeUndefined();
  });

  it('refuses keys that are not content hashes', async () => {
    const cache = fileCache(directory);

    await expect(cache.get('../secret')).rejects.toThrow();
    await expect(
      cache.set('../secret', { audio: new Uint8Array([1]), mimeType: 'audio/mpeg' }),
    ).rejects.toThrow();
  });
});
