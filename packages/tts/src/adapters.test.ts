import { describe, expect, it, vi } from 'vitest';
import { gemini } from './gemini.js';
import { openai } from './openai.js';
import { pcm16ToWav } from './wav.js';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function geminiAudio(pcm: Uint8Array, mimeType = 'audio/L16;codec=pcm;rate=24000') {
  return jsonResponse({
    candidates: [
      {
        finishReason: 'STOP',
        content: {
          parts: [{ inlineData: { mimeType, data: Buffer.from(pcm).toString('base64') } }],
        },
      },
    ],
  });
}

describe('pcm16ToWav', () => {
  it('wraps raw PCM in a 44-byte WAV header', () => {
    const wav = pcm16ToWav(new Uint8Array([1, 0, 2, 0]), 24000);
    const view = new DataView(wav.buffer);
    const text = (offset: number) => String.fromCharCode(...wav.slice(offset, offset + 4));

    expect(wav.byteLength).toBe(48);
    expect(text(0)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(40);
    expect(text(8)).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(24000);
    expect(view.getUint32(28, true)).toBe(48000); // byte rate
    expect(view.getUint16(34, true)).toBe(16);
    expect(text(36)).toBe('data');
    expect(view.getUint32(40, true)).toBe(4);
    expect([...wav.slice(44)]).toEqual([1, 0, 2, 0]);
  });
});

describe('gemini', () => {
  it('calls generateContent with the voice and style, and returns WAV audio', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(geminiAudio(new Uint8Array([1, 0])));
    const synthesize = gemini({
      apiKey: 'test-key',
      model: 'test-tts-model',
      voice: 'Aoede',
      style: 'Read aloud in a warm, welcoming tone.',
      fetch: fetchMock,
    });

    const result = await synthesize({ text: 'Hello', lang: 'en-US', options: {} });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/test-tts-model:generateContent',
    );
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-key');
    expect(JSON.parse(String(init?.body))).toEqual({
      contents: [{ parts: [{ text: 'Read aloud in a warm, welcoming tone: Hello' }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } },
      },
    });
    expect(result.mimeType).toBe('audio/wav');
    expect(result.audio).toEqual(pcm16ToWav(new Uint8Array([1, 0]), 24000));
  });

  it('lets the request choose the voice and style', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(geminiAudio(new Uint8Array([1, 0])));
    const synthesize = gemini({ apiKey: 'k', voice: 'Aoede', style: 'Calm', fetch: fetchMock });

    await synthesize({ text: 'Hi', lang: 'en-US', voice: 'Kore', options: { style: 'Excited' } });

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.contents[0].parts[0].text).toBe('Excited: Hi');
    expect(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe(
      'Kore',
    );
  });

  it('reads the sample rate from the returned mime type', async () => {
    const synthesize = gemini({
      apiKey: 'k',
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(geminiAudio(new Uint8Array([0, 0]), 'audio/L16;rate=16000')),
    });

    const result = await synthesize({ text: 'Hi', lang: 'en-US', options: {} });

    expect(new DataView(result.audio.buffer).getUint32(24, true)).toBe(16000);
  });

  it('throws with the status when the API fails or returns no audio', async () => {
    const failing = gemini({
      apiKey: 'k',
      fetch: vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ error: 'nope' }, 429)),
    });
    const empty = gemini({
      apiKey: 'k',
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(jsonResponse({ candidates: [{ finishReason: 'SAFETY' }] })),
    });

    await expect(failing({ text: 'Hi', lang: 'en-US', options: {} })).rejects.toThrow(/429/);
    await expect(empty({ text: 'Hi', lang: 'en-US', options: {} })).rejects.toThrow(/SAFETY/);
  });
});

describe('openai', () => {
  it('calls the speech endpoint and returns the audio with its type', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(new Uint8Array([9, 9]), { headers: { 'Content-Type': 'audio/mpeg' } }),
      );
    const synthesize = openai({ apiKey: 'sk-test', fetch: fetchMock });

    const result = await synthesize({ text: 'Hello', lang: 'en-US', options: {} });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/audio/speech');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer sk-test');
    expect(JSON.parse(String(init?.body))).toEqual({
      model: 'gpt-4o-mini-tts',
      input: 'Hello',
      voice: 'alloy',
      response_format: 'mp3',
    });
    expect(result).toEqual({ audio: new Uint8Array([9, 9]), mimeType: 'audio/mpeg' });
  });

  it('passes the voice, format and style as instructions', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    const synthesize = openai({ apiKey: 'k', format: 'wav', fetch: fetchMock });

    const result = await synthesize({
      text: 'Hi',
      lang: 'en-US',
      voice: 'coral',
      options: { style: 'Speak slowly' },
    });

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      voice: 'coral',
      response_format: 'wav',
      instructions: 'Speak slowly',
    });
    expect(result.mimeType).toBe('audio/wav');
  });

  it('throws with the status when the API fails', async () => {
    const synthesize = openai({
      apiKey: 'k',
      fetch: vi.fn<typeof fetch>().mockResolvedValue(new Response('bad', { status: 401 })),
    });

    await expect(synthesize({ text: 'Hi', lang: 'en-US', options: {} })).rejects.toThrow(/401/);
  });
});
