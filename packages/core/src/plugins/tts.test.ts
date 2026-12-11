import { describe, expect, it, vi } from 'vitest';
import { createSpeechKey, ttsEndpoint, ttsStatic, type TTSRequest } from './tts.js';

// Reference values computed with Node's crypto module from the canonical JSON strings below.
// The server package (@cursor.js/tts) pins the same values, so client and server keys match.
const HELLO_KEY = '28ee321eab629265c79b44486d50270cad64ddef9129167e2486db8722a61992';
// sha256('{"lang":"tr-TR","options":{"a":1,"style":"warm"},"text":"Merhaba","v":1,"voice":"Kore"}')
const MERHABA_KEY = '356af088bf80b722f6bcdd28aea1d804cbd53871bcd33aef736426cc161b1fcc';

function request(overrides: Partial<TTSRequest> = {}): TTSRequest {
  return {
    text: 'Hello',
    lang: 'en-US',
    options: {},
    key: HELLO_KEY,
    signal: new AbortController().signal,
    ...overrides,
  };
}

function mockFetch(response: Response) {
  return vi.fn<typeof fetch>().mockResolvedValue(response);
}

describe('createSpeechKey', () => {
  it('hashes the canonical JSON form {"lang","options","text","v","voice"}', async () => {
    // sha256('{"lang":"en-US","options":{},"text":"Hello","v":1,"voice":null}')
    await expect(createSpeechKey({ text: 'Hello', lang: 'en-US' })).resolves.toBe(HELLO_KEY);
  });

  it('sorts option keys and drops undefined values', async () => {
    const key = await createSpeechKey({
      text: 'Merhaba',
      lang: 'tr-TR',
      voice: 'Kore',
      options: { style: 'warm', skipped: undefined, a: 1 },
    });

    expect(key).toBe(MERHABA_KEY);
  });

  it('changes when the text, language or voice changes', async () => {
    const base = await createSpeechKey({ text: 'Hello', lang: 'en-US' });

    await expect(createSpeechKey({ text: 'Hello!', lang: 'en-US' })).resolves.not.toBe(base);
    await expect(createSpeechKey({ text: 'Hello', lang: 'en-GB' })).resolves.not.toBe(base);
    await expect(
      createSpeechKey({ text: 'Hello', lang: 'en-US', voice: 'Kore' }),
    ).resolves.not.toBe(base);
  });
});

describe('ttsEndpoint', () => {
  it('posts the request as JSON and returns audio bodies as a Blob', async () => {
    const fetchMock = mockFetch(
      new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'audio/mpeg' } }),
    );
    const provider = ttsEndpoint('/api/tts', { fetch: fetchMock });
    const signal = new AbortController().signal;

    const audio = await provider(request({ voice: 'Kore', options: { style: 'warm' }, signal }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/tts');
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBe(signal);
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(init?.body))).toEqual({
      text: 'Hello',
      lang: 'en-US',
      voice: 'Kore',
      options: { style: 'warm' },
    });
    expect(audio).toBeInstanceOf(Blob);
    expect((audio as Blob).size).toBe(3);
  });

  it('returns the url from a JSON response', async () => {
    const provider = ttsEndpoint('/api/tts', {
      fetch: mockFetch(Response.json({ url: 'https://cdn.example.com/a.mp3' })),
    });

    await expect(provider(request())).resolves.toBe('https://cdn.example.com/a.mp3');
  });

  it('returns null for 204 and 404 so the next source is tried', async () => {
    const noContent = ttsEndpoint('/api/tts', {
      fetch: mockFetch(new Response(null, { status: 204 })),
    });
    const notFound = ttsEndpoint('/api/tts', {
      fetch: mockFetch(new Response('', { status: 404 })),
    });

    await expect(noContent(request())).resolves.toBeNull();
    await expect(notFound(request())).resolves.toBeNull();
  });

  it('throws on other error statuses', async () => {
    const provider = ttsEndpoint('/api/tts', {
      fetch: mockFetch(new Response('', { status: 500 })),
    });

    await expect(provider(request())).rejects.toThrow(/500/);
  });

  it('sends extra headers, including ones computed per request', async () => {
    const fetchMock = mockFetch(new Response(null, { status: 204 }));
    const provider = ttsEndpoint('/api/tts', {
      fetch: fetchMock,
      headers: async () => ({ Authorization: 'Bearer token' }),
    });

    await provider(request());

    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer token',
    );
  });
});

describe('ttsStatic', () => {
  it('returns the file url when a HEAD request finds it', async () => {
    const fetchMock = mockFetch(new Response(null, { status: 200 }));
    const provider = ttsStatic('/voices/', { fetch: fetchMock });

    await expect(provider(request())).resolves.toBe(`/voices/${HELLO_KEY}.mp3`);
    expect(fetchMock.mock.calls[0][0]).toBe(`/voices/${HELLO_KEY}.mp3`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe('HEAD');
  });

  it('uses the configured extension', async () => {
    const provider = ttsStatic('https://cdn.example.com/voices', {
      extension: '.wav',
      fetch: mockFetch(new Response(null, { status: 200 })),
    });

    await expect(provider(request())).resolves.toBe(
      `https://cdn.example.com/voices/${HELLO_KEY}.wav`,
    );
  });

  it('returns null when the file is missing or there is no key', async () => {
    const fetchMock = mockFetch(new Response(null, { status: 404 }));
    const provider = ttsStatic('/voices', { fetch: fetchMock });

    await expect(provider(request())).resolves.toBeNull();
    await expect(provider(request({ key: '' }))).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
