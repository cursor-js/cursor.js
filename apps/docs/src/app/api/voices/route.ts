import { createTTSHandler, type Synthesizer } from '@cursor.js/tts';
import { aiGateway } from '@cursor.js/tts/ai-gateway';
import { fileCache } from '@cursor.js/tts/fs';
import { gemini } from '@cursor.js/tts/gemini';

// Records the site's demo narration. Development only: run `pnpm --filter docs dev` with
// AI_GATEWAY_API_KEY (or a pulled VERCEL_OIDC_TOKEN, or GEMINI_API_KEY) set, play the demos,
// and commit the new files in public/voices. Production serves those files with
// ttsStatic('/voices') and never calls a voice service.
const STYLE = 'Read aloud in a warm, welcoming tone';

function recorderVoice(): Synthesizer | null {
  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) {
    return aiGateway({ model: 'google/gemini-3.8-flash-tts', format: 'wav', instructions: STYLE });
  }
  if (process.env.GEMINI_API_KEY) {
    return gemini({ apiKey: process.env.GEMINI_API_KEY, style: STYLE });
  }
  return null;
}

const voice = process.env.NODE_ENV === 'development' ? recorderVoice() : null;
const recorder = voice
  ? createTTSHandler({ synthesize: voice, cache: fileCache('public/voices') })
  : null;

export async function POST(request: Request) {
  // 204 tells ttsEndpoint() there is no audio, so the browser voice speaks instead.
  return recorder ? recorder(request) : new Response(null, { status: 204 });
}
