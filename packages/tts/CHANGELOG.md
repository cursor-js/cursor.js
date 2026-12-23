# @cursor.js/tts

## 0.1.3

### Patch Changes

- b3cd161: The website moved to https://cursor-js.vercel.app. The links in the READMEs, in `package.json` and in the console warning point there.

## 0.1.2

### Patch Changes

- 82a16d9: Tell bundlers that the package has no side effects, so they can leave out what you do not use.

## 0.1.1

### Patch Changes

- f4ca601: Ship the compiled files. Version 0.1.0 was published without its `dist` folder, so none of its entry points could be imported.

## 0.1.0

### Minor Changes

- 524d63e: Add the `aiGateway()` adapter (`@cursor.js/tts/ai-gateway`): every speech model in Vercel AI Gateway with one key, read from `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` by default.
- 6798b60: New package: the server side of cursor.js narration. `createTTSHandler()` answers `ttsEndpoint()` requests, with Gemini and OpenAI adapters, `memoryCache()` and `fileCache()`.
