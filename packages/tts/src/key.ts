export interface SpeechInput {
  /** The line to speak. */
  text: string;
  /** BCP 47 language tag, e.g. `en-US`. */
  lang: string;
  /** Voice name chosen by the client, if any. */
  voice?: string;
  /** Extra options the client passed for this line. */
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
 * The cache key of a line: SHA-256 hex of the canonical JSON `{"lang","options","text","v","voice"}`.
 * It is the same key `@cursor.js/core` computes in the browser, so files cached under it can be
 * served to `ttsStatic`.
 */
export async function createSpeechKey(input: SpeechInput): Promise<string> {
  const canonical = JSON.stringify(
    canonicalize({
      v: SPEECH_KEY_VERSION,
      text: input.text,
      lang: input.lang,
      voice: input.voice ?? null,
      options: input.options ?? {},
    }),
  );
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical),
  );

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
