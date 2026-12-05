import type { SynthesizedAudio, Synthesizer } from './types.js';
import { base64ToBytes } from './wav.js';

export interface AIGatewayOptions {
  /**
   * Speech model ID from https://ai-gateway.vercel.sh/v1/models, e.g. `google/gemini-3.8-flash-tts`,
   * `openai/tts-1` or `elevenlabs/eleven-flash-v2.5`.
   */
  model: string;
  /**
   * AI Gateway API key. Default: the `AI_GATEWAY_API_KEY` environment variable, then
   * `VERCEL_OIDC_TOKEN` (set automatically on Vercel deployments).
   */
  apiKey?: string;
  /** Voice used when the client sends none. Available voices depend on the model. */
  voice?: string;
  /** How to read the lines. A line's `instructions` or `style` option wins. */
  instructions?: string;
  /** Output format, such as `mp3` or `wav`. Default: the model's own default. */
  format?: string;
  /** API origin. Default: `https://ai-gateway.vercel.sh`. */
  baseUrl?: string;
  /** Custom `fetch`, e.g. for tests. */
  fetch?: typeof fetch;
}

const TYPE_BY_FORMAT: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  opus: 'audio/ogg',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

function env(name: string): string | undefined {
  return typeof process !== 'undefined' ? process.env[name] || undefined : undefined;
}

function lineInstructions(options: Record<string, unknown>, fallback?: string): string | undefined {
  for (const value of [options.instructions, options.style, fallback]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

/** Recognizes the audio container from its first bytes. */
function detectType(audio: Uint8Array, format?: string): string {
  const text = String.fromCharCode(...audio.subarray(0, 4));
  if (text === 'RIFF') return 'audio/wav';
  if (text.startsWith('ID3') || (audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0))
    return 'audio/mpeg';
  if (text === 'OggS') return 'audio/ogg';
  if (text === 'fLaC') return 'audio/flac';
  return (format && TYPE_BY_FORMAT[format.toLowerCase()]) || 'application/octet-stream';
}

/**
 * Generates speech through Vercel AI Gateway, so one key reaches every speech model in its
 * catalog (Google Gemini, OpenAI, ElevenLabs, Microsoft, Mistral, …).
 */
export function aiGateway(options: AIGatewayOptions): Synthesizer {
  const baseUrl = (options.baseUrl ?? 'https://ai-gateway.vercel.sh').replace(/\/+$/, '');

  return async ({ text, voice, options: lineOptions }): Promise<SynthesizedAudio> => {
    const apiKey = options.apiKey ?? env('AI_GATEWAY_API_KEY') ?? env('VERCEL_OIDC_TOKEN');
    if (!apiKey) {
      throw new Error(
        'AI Gateway needs credentials: pass apiKey or set AI_GATEWAY_API_KEY (or VERCEL_OIDC_TOKEN).',
      );
    }

    const instructions = lineInstructions(lineOptions, options.instructions);
    const chosenVoice = voice ?? options.voice;
    const doFetch = options.fetch ?? fetch;

    const response = await doFetch(`${baseUrl}/v4/ai/speech-model`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'ai-gateway-protocol-version': '0.0.1',
        'ai-speech-model-specification-version': '4',
        'ai-model-id': options.model,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        ...(chosenVoice ? { voice: chosenVoice } : {}),
        ...(options.format ? { outputFormat: options.format } : {}),
        ...(instructions ? { instructions } : {}),
      }),
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      throw new Error(`AI Gateway speech request failed with ${response.status}: ${detail}`);
    }

    const data = (await response.json()) as { audio?: unknown };
    if (typeof data.audio !== 'string' || !data.audio) {
      throw new Error('AI Gateway returned no audio.');
    }

    const audio = base64ToBytes(data.audio);
    return { audio, mimeType: detectType(audio, options.format) };
  };
}
