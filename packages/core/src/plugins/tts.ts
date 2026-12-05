/**
 * Text-to-speech providers for `SpeechPlugin`.
 *
 * A provider turns one line of narration into audio. `SpeechPlugin` tries its providers in
 * order and plays the first audio it gets; when none has audio it can fall back to the
 * browser's own voice.
 */

export interface TTSRequest {
  /** The line to speak. */
  text: string;
  /** BCP 47 language tag, e.g. `en-US` or `tr-TR`. */
  lang: string;
  /** Voice name for the provider, if one was configured. */
  voice?: string;
  /** Extra options passed per line with `say(text, { speech: { ... } })`. */
  options: Record<string, unknown>;
  /**
   * Content hash of `text`, `lang`, `voice` and `options` (see `createSpeechKey`).
   * The same line always gets the same key, so it can name cached or pre-generated files.
   * Empty when the page has no Web Crypto (an insecure `http:` origin).
   */
  key: string;
  /** Aborted when the line is interrupted or the cursor is destroyed. */
  signal: AbortSignal;
}

/**
 * Audio a provider can return: an audio URL (`https:`, `blob:` or `data:`), the audio bytes,
 * or a `fetch` response whose body is audio.
 */
export type TTSAudio = string | Blob | ArrayBuffer | Response;

/** Returns audio for a line, or `null` to let the next provider try. */
export type TTSProvider = (request: TTSRequest) => Promise<TTSAudio | null | undefined>;

export interface SpeechKeyInput {
  text: string;
  lang: string;
  voice?: string;
  options?: Record<string, unknown>;
}

const SPEECH_KEY_VERSION = 1;

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const item = (value as Record<string, unknown>)[key];
      if (item !== undefined && typeof item !== 'function') {
        result[key] = canonicalize(item);
      }
    }
    return result;
  }

  return value;
}

/**
 * Hashes a line of narration into a stable cache key: the SHA-256 hex digest of the canonical
 * JSON `{"lang","options","text","v","voice"}` with object keys sorted and `undefined` dropped.
 * `@cursor.js/tts` computes the same key on the server.
 */
export async function createSpeechKey(input: SpeechKeyInput): Promise<string> {
  const canonical = JSON.stringify(
    canonicalize({
      v: SPEECH_KEY_VERSION,
      text: input.text,
      lang: input.lang,
      voice: input.voice ?? null,
      options: input.options ?? {},
    }),
  );
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export interface TTSEndpointOptions {
  /** Extra request headers, or a function that returns them for each request. */
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  /** Custom `fetch`, e.g. for tests. */
  fetch?: typeof fetch;
}

/**
 * Sends each line to your own endpoint.
 *
 * The endpoint receives `POST` with JSON `{ text, lang, voice, options }` and answers with one of:
 * - `200` and an `audio/*` body,
 * - `200` and JSON `{ "url": "..." }`,
 * - `204` (or `404`) when it has no audio, so the next provider is tried.
 *
 * `@cursor.js/tts` implements this protocol on the server.
 */
export function ttsEndpoint(url: string, options: TTSEndpointOptions = {}): TTSProvider {
  return async ({ text, lang, voice, options: lineOptions, signal }) => {
    const extraHeaders =
      typeof options.headers === 'function' ? await options.headers() : options.headers;
    const headers = new Headers(extraHeaders);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (!headers.has('Accept')) headers.set('Accept', 'audio/*, application/json');

    const doFetch = options.fetch ?? fetch;
    const response = await doFetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text, lang, voice, options: lineOptions }),
      signal,
    });

    if (response.status === 204 || response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`TTS endpoint ${url} responded with ${response.status}`);
    }

    const contentType = response.headers.get('Content-Type') ?? '';
    if (contentType.includes('application/json')) {
      const data: unknown = await response.json();
      const audioUrl =
        data !== null && typeof data === 'object' ? (data as { url?: unknown }).url : undefined;
      return typeof audioUrl === 'string' && audioUrl ? audioUrl : null;
    }

    return response.blob();
  };
}

export interface TTSStaticOptions {
  /** File extension of the audio files. Default: `mp3`. */
  extension?: string;
  /** Custom `fetch`, e.g. for tests. */
  fetch?: typeof fetch;
}

/**
 * Plays pre-generated files named `<key>.<extension>` from a folder or CDN, for example
 * `/voices/<key>.mp3`. Missing files return `null`, so the next provider is tried.
 */
export function ttsStatic(baseUrl: string, options: TTSStaticOptions = {}): TTSProvider {
  const base = baseUrl.replace(/\/+$/, '');
  const extension = (options.extension ?? 'mp3').replace(/^\./, '');

  return async ({ key, signal }) => {
    if (!key) return null;

    const url = `${base}/${key}.${extension}`;
    const doFetch = options.fetch ?? fetch;
    const response = await doFetch(url, { method: 'HEAD', signal });

    return response.ok ? url : null;
  };
}
