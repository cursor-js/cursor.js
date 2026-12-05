import { createTTSHandler } from '@cursor.js/tts';
import { fileCache } from '@cursor.js/tts/fs';
import { gemini } from '@cursor.js/tts/gemini';

// Records the site's demo narration. Development only: run `pnpm --filter docs dev` with
// GEMINI_API_KEY set, play the demos, and commit the new files in public/voices. Production
// serves those files with ttsStatic('/voices') and never calls a voice service.
const recorder =
  process.env.NODE_ENV === 'development' && process.env.GEMINI_API_KEY
    ? createTTSHandler({
        synthesize: gemini({
          apiKey: process.env.GEMINI_API_KEY,
          style: 'Read aloud in a warm, welcoming tone',
        }),
        cache: fileCache('public/voices'),
      })
    : null;

export async function POST(request: Request) {
  // 204 tells ttsEndpoint() there is no audio, so the browser voice speaks instead.
  return recorder ? recorder(request) : new Response(null, { status: 204 });
}
