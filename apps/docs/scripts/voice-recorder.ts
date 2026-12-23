import { createTTSHandler, type Synthesizer } from '@cursor.js/tts';
import { aiGateway } from '@cursor.js/tts/ai-gateway';
import { fileCache } from '@cursor.js/tts/fs';
import { gemini } from '@cursor.js/tts/gemini';
import { buffer } from 'node:stream/consumers';
import { loadEnv, type Plugin } from 'vite';

const STYLE = 'Read aloud in a warm, welcoming tone';

function recorderVoice(env: Record<string, string>): Synthesizer | null {
  const gatewayKey = env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN;
  if (gatewayKey) {
    return aiGateway({
      apiKey: gatewayKey,
      model: 'google/gemini-3.8-flash-tts',
      format: 'wav',
      instructions: STYLE,
    });
  }
  return env.GEMINI_API_KEY ? gemini({ apiKey: env.GEMINI_API_KEY, style: STYLE }) : null;
}

/**
 * Records the narration of the site's demos, in development only. Run `pnpm --filter docs dev` with
 * AI_GATEWAY_API_KEY (or a pulled VERCEL_OIDC_TOKEN, or GEMINI_API_KEY) set, play the demos, and
 * commit the new files in public/voices. The built site plays those files with `ttsStatic()`.
 */
export function voiceRecorder(): Plugin {
  return {
    name: 'voice-recorder',
    apply: 'serve',
    configureServer(server) {
      const voice = recorderVoice(loadEnv(server.config.mode, server.config.root, ''));
      const record =
        voice && createTTSHandler({ synthesize: voice, cache: fileCache('public/voices') });

      server.middlewares.use('/api/voices', async (request, response, next) => {
        try {
          // 204 tells ttsEndpoint() that there is no audio, so the browser voice speaks instead.
          const answer = record
            ? await record(
                new Request(`http://${request.headers.host}/api/voices`, {
                  method: request.method,
                  headers: request.headers as Record<string, string>,
                  body:
                    request.method === 'POST' ? new Uint8Array(await buffer(request)) : undefined,
                }),
              )
            : new Response(null, { status: 204 });

          response.writeHead(answer.status, Object.fromEntries(answer.headers));
          response.end(new Uint8Array(await answer.arrayBuffer()));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
