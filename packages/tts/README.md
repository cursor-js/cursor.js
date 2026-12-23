# @cursor.js/tts

The server side of [cursor.js](https://cursor-js.vercel.app) narration. One request handler that turns lines into audio for `ttsEndpoint()` in `@cursor.js/core`, adapters for Gemini and OpenAI, and caches. No dependencies.

## Install

```bash
npm install @cursor.js/tts
```

Node.js 20 or later, or any runtime with `fetch`, `Request`, `Response` and Web Crypto.

## Usage

```ts
// app/api/tts/route.ts (Next.js). Also works in Hono, Bun, Deno and Cloudflare Workers.
import { createTTSHandler, memoryCache } from '@cursor.js/tts';
import { gemini } from '@cursor.js/tts/gemini';

export const POST = createTTSHandler({
  synthesize: gemini({ apiKey: process.env.GEMINI_API_KEY!, voice: 'Aoede' }),
  cache: memoryCache(),
});
```

In the page:

```ts
import { Cursor, SayPlugin, SpeechPlugin, ttsEndpoint } from '@cursor.js/core';

const cursor = new Cursor()
  .use(new SayPlugin())
  .use(new SpeechPlugin({ tts: ttsEndpoint('/api/tts') }));
```

## Adapters

- `@cursor.js/tts/gemini`: `gemini({ apiKey, model?, voice?, style? })`, returns WAV.
- `@cursor.js/tts/openai`: `openai({ apiKey, model?, voice?, instructions?, format? })`.
- `@cursor.js/tts/ai-gateway`: `aiGateway({ model, apiKey?, voice?, instructions?, format? })`, every speech model in Vercel AI Gateway (Gemini, OpenAI, ElevenLabs, Microsoft, …) with one key. Reads `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` by default.
- Your own: any `async ({ text, lang, voice, options }) => ({ audio, mimeType })`.

## Caches

- `memoryCache({ maxEntries })` keeps recent lines in memory.
- `fileCache(directory)` from `@cursor.js/tts/fs` writes `<key>.<ext>` files (Node.js only). Point it at `public/voices` during development, commit the files, and play them in production with `ttsStatic('/voices')`, without an endpoint or API key.

## Endpoint protocol

`POST` JSON `{ text, lang, voice, options }`. Answers `200` with the audio and an `X-TTS-Key` header, `400`/`413` for bad input, `401` when `authorize` refuses, and `502` when the voice service fails.

## Docs

https://cursor-js.vercel.app/docs/plugins/tts

## License

MIT
