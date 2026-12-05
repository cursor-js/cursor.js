import { createSpeechKey } from './key.js';
import type { SpeechRequest, SynthesizedAudio, Synthesizer, TTSCache } from './types.js';

export interface TTSHandlerOptions {
  /** Turns a line into audio, e.g. `gemini({ apiKey })` or `openai({ apiKey })`. */
  synthesize: Synthesizer;
  /** Where generated lines are kept, e.g. `fileCache('public/voices')` or `memoryCache()`. */
  cache?: TTSCache;
  /** Longest line accepted, in characters. Default: 500. */
  maxTextLength?: number;
  /** Language used when the request has none. Default: `en-US`. */
  defaultLang?: string;
  /**
   * Other origins whose pages may call this endpoint (CORS). Pages on the endpoint's own origin
   * need nothing. Use `['*']` to allow any origin.
   */
  allowedOrigins?: string[];
  /** Decides whether a request may generate audio, e.g. by checking a session or token. */
  authorize?: (request: Request) => boolean | Promise<boolean>;
}

const EXPOSED_HEADERS = 'X-TTS-Key, X-TTS-Cache';

function jsonError(status: number, message: string, headers: Headers): Response {
  headers.set('Content-Type', 'application/json');
  return new Response(JSON.stringify({ error: message }), { status, headers });
}

function corsHeaders(request: Request, allowedOrigins: string[] | undefined): Headers | null {
  const origin = request.headers.get('Origin');
  if (!origin || !allowedOrigins) return null;
  if (!allowedOrigins.includes('*') && !allowedOrigins.includes(origin)) return null;

  const headers = new Headers({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Expose-Headers': EXPOSED_HEADERS,
    Vary: 'Origin',
  });
  return headers;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseSpeechRequest(body: unknown, defaultLang: string): SpeechRequest | { error: string } {
  if (!isPlainObject(body)) return { error: 'The body must be a JSON object.' };

  const { text, lang, voice, options } = body;
  if (typeof text !== 'string' || !text.trim())
    return { error: '`text` must be a non-empty string.' };
  if (lang !== undefined && lang !== null && typeof lang !== 'string') {
    return { error: '`lang` must be a string.' };
  }
  if (voice !== undefined && voice !== null && typeof voice !== 'string') {
    return { error: '`voice` must be a string.' };
  }
  if (options !== undefined && options !== null && !isPlainObject(options)) {
    return { error: '`options` must be an object.' };
  }

  return {
    text,
    lang: typeof lang === 'string' && lang ? lang : defaultLang,
    voice: typeof voice === 'string' && voice ? voice : undefined,
    options: isPlainObject(options) ? options : {},
  };
}

function audioResponse(
  audio: SynthesizedAudio,
  key: string,
  cacheStatus: 'hit' | 'miss',
  headers: Headers,
): Response {
  const body = new Uint8Array(audio.audio.byteLength);
  body.set(audio.audio);

  headers.set('Content-Type', audio.mimeType);
  headers.set('X-TTS-Key', key);
  headers.set('X-TTS-Cache', cacheStatus);
  headers.set('Cache-Control', 'no-store');
  return new Response(body, { status: 200, headers });
}

/**
 * Creates the endpoint `ttsEndpoint()` talks to: `POST { text, lang, voice, options }` → audio.
 * It is a standard `(Request) => Promise<Response>` function, so it works as a Next.js route
 * handler and in Hono, Bun, Deno and Cloudflare Workers.
 */
export function createTTSHandler(
  options: TTSHandlerOptions,
): (request: Request) => Promise<Response> {
  const maxTextLength = options.maxTextLength ?? 500;
  const defaultLang = options.defaultLang ?? 'en-US';
  const inFlight = new Map<string, Promise<SynthesizedAudio>>();

  async function generate(key: string, speech: SpeechRequest): Promise<SynthesizedAudio> {
    const existing = inFlight.get(key);
    if (existing) return existing;

    const work = (async () => {
      const audio = await options.synthesize(speech);
      if (options.cache) {
        try {
          await options.cache.set(key, audio);
        } catch (error) {
          console.error('[cursor.js/tts] Could not cache a generated line.', error);
        }
      }
      return audio;
    })();

    inFlight.set(key, work);
    try {
      return await work;
    } finally {
      inFlight.delete(key);
    }
  }

  return async function handleTTSRequest(request: Request): Promise<Response> {
    const cors = corsHeaders(request, options.allowedOrigins);

    if (request.method === 'OPTIONS') {
      if (!cors) return new Response(null, { status: 403 });
      cors.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      cors.set(
        'Access-Control-Allow-Headers',
        request.headers.get('Access-Control-Request-Headers') ?? 'Content-Type',
      );
      cors.set('Access-Control-Max-Age', '86400');
      return new Response(null, { status: 204, headers: cors });
    }

    const headers = cors ?? new Headers();

    if (request.method !== 'POST') {
      headers.set('Allow', 'POST, OPTIONS');
      return jsonError(405, 'Use POST.', headers);
    }

    if (options.authorize && !(await options.authorize(request))) {
      return jsonError(401, 'Not allowed to generate speech.', headers);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, 'The body must be JSON.', headers);
    }

    const speech = parseSpeechRequest(body, defaultLang);
    if ('error' in speech) return jsonError(400, speech.error, headers);
    if (speech.text.length > maxTextLength) {
      return jsonError(413, `\`text\` is longer than ${maxTextLength} characters.`, headers);
    }

    const key = await createSpeechKey(speech);

    try {
      const cached = await options.cache?.get(key);
      if (cached) return audioResponse(cached, key, 'hit', headers);
    } catch (error) {
      console.error('[cursor.js/tts] Could not read the cache.', error);
    }

    try {
      const audio = await generate(key, speech);
      return audioResponse(audio, key, 'miss', headers);
    } catch (error) {
      console.error('[cursor.js/tts] Speech synthesis failed.', error);
      return jsonError(502, 'Speech synthesis failed.', headers);
    }
  };
}
