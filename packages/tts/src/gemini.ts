import type { SynthesizedAudio, Synthesizer } from './types.js';
import { base64ToBytes, pcm16ToWav } from './wav.js';

export interface GeminiOptions {
  /** Your Gemini API key. Keep it on the server. */
  apiKey: string;
  /** A Gemini text-to-speech model. Default: `gemini-3.1-flash-tts-preview`. */
  model?: string;
  /** Prebuilt voice used when the client sends none. Default: `Aoede`. */
  voice?: string;
  /** How to read the lines, e.g. `Read aloud in a warm, welcoming tone`. A line's `style` option wins. */
  style?: string;
  /** API origin. Default: `https://generativelanguage.googleapis.com`. */
  baseUrl?: string;
  /** Custom `fetch`, e.g. for tests. */
  fetch?: typeof fetch;
}

interface GeminiResponse {
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
  }>;
}

function lineStyle(options: Record<string, unknown>, fallback?: string): string | undefined {
  for (const value of [options.style, options.instructions, fallback]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

/** Generates speech with Gemini text-to-speech and returns WAV audio. */
export function gemini(options: GeminiOptions): Synthesizer {
  const model = options.model ?? 'gemini-3.1-flash-tts-preview';
  const baseUrl = (options.baseUrl ?? 'https://generativelanguage.googleapis.com').replace(
    /\/+$/,
    '',
  );

  return async ({ text, voice, options: lineOptions }): Promise<SynthesizedAudio> => {
    const style = lineStyle(lineOptions, options.style);
    const prompt = style ? `${style.replace(/[\s.:]+$/, '')}: ${text}` : text;
    const doFetch = options.fetch ?? fetch;

    const response = await doFetch(
      `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': options.apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice ?? options.voice ?? 'Aoede' },
              },
            },
          },
        }),
      },
    );

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      throw new Error(`Gemini TTS request failed with ${response.status}: ${detail}`);
    }

    const data = (await response.json()) as GeminiResponse;
    const candidates = data.candidates ?? [];
    const part = candidates
      .flatMap((candidate) => candidate.content?.parts ?? [])
      .find((item) => item.inlineData?.data);

    if (!part?.inlineData?.data) {
      const reason = candidates[0]?.finishReason ?? 'unknown';
      throw new Error(`Gemini returned no audio (finishReason: ${reason}).`);
    }

    const mimeType = part.inlineData.mimeType ?? '';
    const bytes = base64ToBytes(part.inlineData.data);

    if (/audio\/(l16|pcm)/i.test(mimeType) || mimeType.toLowerCase().includes('codec=pcm')) {
      const rate = Number.parseInt(/rate=(\d+)/i.exec(mimeType)?.[1] ?? '', 10) || 24000;
      return { audio: pcm16ToWav(bytes, rate), mimeType: 'audio/wav' };
    }

    return { audio: bytes, mimeType: mimeType || 'audio/wav' };
  };
}
