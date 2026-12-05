import type { SynthesizedAudio, Synthesizer } from './types.js';

export type OpenAIAudioFormat = 'mp3' | 'wav' | 'opus' | 'aac' | 'flac';

export interface OpenAIOptions {
  /** Your OpenAI API key. Keep it on the server. */
  apiKey: string;
  /** Speech model. Default: `gpt-4o-mini-tts`. */
  model?: string;
  /** Voice used when the client sends none. Default: `alloy`. */
  voice?: string;
  /** How to read the lines. A line's `instructions` or `style` option wins. */
  instructions?: string;
  /** Audio format. Default: `mp3`. */
  format?: OpenAIAudioFormat;
  /** API origin. Default: `https://api.openai.com`. */
  baseUrl?: string;
  /** Custom `fetch`, e.g. for tests. */
  fetch?: typeof fetch;
}

const TYPE_BY_FORMAT: Record<OpenAIAudioFormat, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  opus: 'audio/ogg',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

function lineInstructions(options: Record<string, unknown>, fallback?: string): string | undefined {
  for (const value of [options.instructions, options.style, fallback]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

/** Generates speech with OpenAI's `audio/speech` endpoint. */
export function openai(options: OpenAIOptions): Synthesizer {
  const format = options.format ?? 'mp3';
  const baseUrl = (options.baseUrl ?? 'https://api.openai.com').replace(/\/+$/, '');

  return async ({ text, voice, options: lineOptions }): Promise<SynthesizedAudio> => {
    const instructions = lineInstructions(lineOptions, options.instructions);
    const doFetch = options.fetch ?? fetch;

    const response = await doFetch(`${baseUrl}/v1/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model ?? 'gpt-4o-mini-tts',
        input: text,
        voice: voice ?? options.voice ?? 'alloy',
        response_format: format,
        ...(instructions ? { instructions } : {}),
      }),
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      throw new Error(`OpenAI speech request failed with ${response.status}: ${detail}`);
    }

    return {
      audio: new Uint8Array(await response.arrayBuffer()),
      mimeType: TYPE_BY_FORMAT[format],
    };
  };
}
