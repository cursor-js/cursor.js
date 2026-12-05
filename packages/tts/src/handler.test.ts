import { describe, expect, it, vi } from 'vitest';
import { createTTSHandler, memoryCache, type Synthesizer } from './index.js';

const HELLO_KEY = '28ee321eab629265c79b44486d50270cad64ddef9129167e2486db8722a61992';

function post(body: unknown, init: { origin?: string; headers?: Record<string, string> } = {}) {
  return new Request('https://app.example.com/api/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(init.origin ? { Origin: init.origin } : {}),
      ...init.headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function synth(): ReturnType<typeof vi.fn<Synthesizer>> {
  return vi.fn<Synthesizer>().mockResolvedValue({
    audio: new Uint8Array([1, 2, 3]),
    mimeType: 'audio/mpeg',
  });
}

describe('createTTSHandler', () => {
  it('returns synthesized audio with its key', async () => {
    const synthesize = synth();
    const handler = createTTSHandler({ synthesize });

    const response = await handler(post({ text: 'Hello', lang: 'en-US' }));

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(response.headers.get('X-TTS-Key')).toBe(HELLO_KEY);
    expect(response.headers.get('X-TTS-Cache')).toBe('miss');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(synthesize).toHaveBeenCalledWith({
      text: 'Hello',
      lang: 'en-US',
      voice: undefined,
      options: {},
    });
  });

  it('serves repeated lines from the cache', async () => {
    const synthesize = synth();
    const handler = createTTSHandler({ synthesize, cache: memoryCache() });

    await handler(post({ text: 'Hello', lang: 'en-US' }));
    const second = await handler(post({ text: 'Hello', lang: 'en-US' }));

    expect(second.headers.get('X-TTS-Cache')).toBe('hit');
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it('synthesizes a line once when the same request arrives twice at the same time', async () => {
    const synthesize = vi.fn<Synthesizer>(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ audio: new Uint8Array([1]), mimeType: 'audio/mpeg' }), 20),
        ),
    );
    const handler = createTTSHandler({ synthesize });

    const [a, b] = await Promise.all([
      handler(post({ text: 'Hello', lang: 'en-US' })),
      handler(post({ text: 'Hello', lang: 'en-US' })),
    ]);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it('uses the default language when the request has none', async () => {
    const synthesize = synth();
    const handler = createTTSHandler({ synthesize, defaultLang: 'tr-TR' });

    await handler(post({ text: 'Merhaba', voice: 'Kore', options: { style: 'warm' } }));

    expect(synthesize).toHaveBeenCalledWith({
      text: 'Merhaba',
      lang: 'tr-TR',
      voice: 'Kore',
      options: { style: 'warm' },
    });
  });

  it('rejects methods other than POST', async () => {
    const handler = createTTSHandler({ synthesize: synth() });

    const response = await handler(new Request('https://app.example.com/api/tts'));

    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toContain('POST');
  });

  it('rejects bodies that are not valid speech requests', async () => {
    const synthesize = synth();
    const handler = createTTSHandler({ synthesize });

    expect((await handler(post('not json'))).status).toBe(400);
    expect((await handler(post({ text: '   ' }))).status).toBe(400);
    expect((await handler(post({ text: 'hi', voice: 3 }))).status).toBe(400);
    expect((await handler(post({ text: 'hi', options: [1] }))).status).toBe(400);
    expect(synthesize).not.toHaveBeenCalled();
  });

  it('rejects lines longer than maxTextLength', async () => {
    const synthesize = synth();
    const handler = createTTSHandler({ synthesize, maxTextLength: 5 });

    expect((await handler(post({ text: 'too long' }))).status).toBe(413);
    expect(synthesize).not.toHaveBeenCalled();
  });

  it('asks authorize before doing any work', async () => {
    const synthesize = synth();
    const authorize = vi.fn((request: Request) => request.headers.get('X-Token') === 'secret');
    const handler = createTTSHandler({ synthesize, authorize });

    expect((await handler(post({ text: 'hi' }))).status).toBe(401);
    expect((await handler(post({ text: 'hi' }, { headers: { 'X-Token': 'secret' } }))).status).toBe(
      200,
    );
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it('answers CORS preflight only for allowed origins', async () => {
    const handler = createTTSHandler({
      synthesize: synth(),
      allowedOrigins: ['https://docs.example.com'],
    });
    const preflight = (origin: string) =>
      new Request('https://app.example.com/api/tts', {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      });

    const allowed = await handler(preflight('https://docs.example.com'));
    expect(allowed.status).toBe(204);
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('https://docs.example.com');
    expect(allowed.headers.get('Access-Control-Allow-Methods')).toContain('POST');
    expect(allowed.headers.get('Access-Control-Allow-Headers')).toBe('content-type');

    const denied = await handler(preflight('https://evil.example.com'));
    expect(denied.status).toBe(403);
    expect(denied.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('adds CORS headers to responses for allowed origins', async () => {
    const handler = createTTSHandler({
      synthesize: synth(),
      allowedOrigins: ['https://docs.example.com'],
    });

    const response = await handler(post({ text: 'hi' }, { origin: 'https://docs.example.com' }));

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://docs.example.com');
    expect(response.headers.get('Access-Control-Expose-Headers')).toContain('X-TTS-Key');
  });

  it('returns 502 without leaking the provider error when synthesis fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = createTTSHandler({
      synthesize: vi.fn<Synthesizer>().mockRejectedValue(new Error('quota exceeded for key abc')),
    });

    const response = await handler(post({ text: 'hi' }));

    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('abc');
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('memoryCache', () => {
  it('evicts the least recently used line beyond maxEntries', async () => {
    const cache = memoryCache({ maxEntries: 2 });
    const audio = (n: number) => ({ audio: new Uint8Array([n]), mimeType: 'audio/mpeg' });

    await cache.set('a', audio(1));
    await cache.set('b', audio(2));
    await cache.get('a');
    await cache.set('c', audio(3));

    expect(await cache.get('a')).toEqual(audio(1));
    expect(await cache.get('b')).toBeUndefined();
    expect(await cache.get('c')).toEqual(audio(3));
  });
});
