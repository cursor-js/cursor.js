import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiGateway } from './ai-gateway.js';

const WAV = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4]); // "RIFF…"
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0]); // "ID3…"

function speechResponse(audio: Uint8Array, status = 200) {
  return new Response(
    JSON.stringify({ audio: Buffer.from(audio).toString('base64'), warnings: [] }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

describe('aiGateway', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('calls the AI Gateway speech endpoint and returns the decoded audio', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(speechResponse(WAV));
    const synthesize = aiGateway({
      apiKey: 'gw-key',
      model: 'google/gemini-3.8-flash-tts',
      voice: 'Kore',
      instructions: 'Warm and relaxed',
      format: 'wav',
      fetch: fetchMock,
    });

    const result = await synthesize({ text: 'Hello', lang: 'en-US', options: {} });

    const [url, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(url).toBe('https://ai-gateway.vercel.sh/v4/ai/speech-model');
    expect(init?.method).toBe('POST');
    expect(headers.get('Authorization')).toBe('Bearer gw-key');
    expect(headers.get('ai-model-id')).toBe('google/gemini-3.8-flash-tts');
    expect(headers.get('ai-gateway-protocol-version')).toBe('0.0.1');
    expect(headers.get('ai-speech-model-specification-version')).toBe('4');
    expect(JSON.parse(String(init?.body))).toEqual({
      text: 'Hello',
      voice: 'Kore',
      outputFormat: 'wav',
      instructions: 'Warm and relaxed',
    });
    expect(result).toEqual({ audio: WAV, mimeType: 'audio/wav' });
  });

  it('lets the request choose the voice and style, and detects MP3', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(speechResponse(MP3));
    const synthesize = aiGateway({
      apiKey: 'k',
      model: 'openai/tts-1',
      voice: 'alloy',
      fetch: fetchMock,
    });

    const result = await synthesize({
      text: 'Hi',
      lang: 'en-US',
      voice: 'nova',
      options: { style: 'Cheerful' },
    });

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      text: 'Hi',
      voice: 'nova',
      instructions: 'Cheerful',
    });
    expect(result.mimeType).toBe('audio/mpeg');
  });

  it('reads AI_GATEWAY_API_KEY, then VERCEL_OIDC_TOKEN, from the environment', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => speechResponse(MP3));
    vi.stubEnv('AI_GATEWAY_API_KEY', '');
    vi.stubEnv('VERCEL_OIDC_TOKEN', 'oidc-token');

    await aiGateway({ model: 'openai/tts-1', fetch: fetchMock })({
      text: 'Hi',
      lang: 'en',
      options: {},
    });
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer oidc-token',
    );

    vi.stubEnv('AI_GATEWAY_API_KEY', 'gw-key');
    await aiGateway({ model: 'openai/tts-1', fetch: fetchMock })({
      text: 'Hi',
      lang: 'en',
      options: {},
    });
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('Authorization')).toBe(
      'Bearer gw-key',
    );
  });

  it('fails clearly without credentials or when the gateway refuses', async () => {
    vi.stubEnv('AI_GATEWAY_API_KEY', '');
    vi.stubEnv('VERCEL_OIDC_TOKEN', '');
    const noKey = aiGateway({ model: 'openai/tts-1', fetch: vi.fn<typeof fetch>() });
    const refused = aiGateway({
      apiKey: 'k',
      model: 'openai/tts-1',
      fetch: vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response('{"error":"no credits"}', { status: 402 })),
    });

    await expect(noKey({ text: 'Hi', lang: 'en', options: {} })).rejects.toThrow(
      /AI_GATEWAY_API_KEY/,
    );
    await expect(refused({ text: 'Hi', lang: 'en', options: {} })).rejects.toThrow(/402/);
  });
});
