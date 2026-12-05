export interface SpeechRequest {
  /** The line to speak. */
  text: string;
  /** BCP 47 language tag, e.g. `en-US`. */
  lang: string;
  /** Voice name chosen by the client, if any. Adapters fall back to their own default. */
  voice?: string;
  /** Extra options the client passed for this line, e.g. `{ style: 'Cheerful' }`. */
  options: Record<string, unknown>;
}

export interface SynthesizedAudio {
  /** The audio file's bytes. */
  audio: Uint8Array;
  /** Its type, e.g. `audio/mpeg` or `audio/wav`. */
  mimeType: string;
}

/** Turns one line into audio. `gemini()` and `openai()` return one; you can write your own. */
export type Synthesizer = (request: SpeechRequest) => Promise<SynthesizedAudio>;

/** Stores audio by line key. `memoryCache()` and `fileCache()` implement it. */
export interface TTSCache {
  get(key: string): Promise<SynthesizedAudio | null | undefined>;
  set(key: string, audio: SynthesizedAudio): Promise<void>;
}
