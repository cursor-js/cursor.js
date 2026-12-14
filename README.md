# cursor.js

A realistic, human-like virtual cursor for interactive tutorials, product demos, frontend automation and end-to-end testing. It moves along Bezier curves (inspired by Fitts's Law) and dispatches real DOM events (`pointerdown`, `mousedown`, `click`, `input`, …) inside the page, so it works with React, Vue, Angular or plain HTML.

Everything in this repository is free and open source under the [MIT License](LICENSE).

## Packages

| Package                                  | What it is                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [`@cursor.js/core`](packages/core)       | The cursor engine and the built-in plugins. No dependencies.                                                              |
| [`@cursor.js/plugins`](packages/plugins) | Trail, particles, outline, spotlight, floating bubbles, wait-for-user steps and cursor themes. Formerly `@cursor.js/pro`. |
| [`@cursor.js/tts`](packages/tts)         | The server side of narration: an endpoint handler with Gemini and OpenAI adapters and caches.                             |

## Installation

```bash
npm install @cursor.js/core
```

## Usage

```ts
import { Cursor } from '@cursor.js/core';

const cursor = new Cursor({ speed: 0.5, humanize: true });

// Actions are queued; await waits for the whole chain.
await cursor
  .hover('#submit-btn')
  .wait(500)
  .click('#submit-btn')
  .type('.search-input', 'Hello World', { delay: 50 }).finished;
```

## Plugins

- **Built into `@cursor.js/core`:** ThemePlugin, IndicatorPlugin, RipplePlugin, ClickSoundPlugin, SoundPlugin, LoggingPlugin, SayPlugin, SpeechPlugin, PromptPlugin.
- **In `@cursor.js/plugins`:** TrailPlugin, ParticlePlugin, OutlinePlugin, SpotlightPlugin, FloatingPlugin, WaitForUserPlugin, and cursor themes in `@cursor.js/plugins/cursors`.
- **Narration:** `SpeechPlugin` speaks with the browser's voice, or with any voice service through TTS providers: your own endpoint (`ttsEndpoint`), pre-generated files (`ttsStatic`) or a function. See [Text to Speech](https://cursorjs.com/docs/plugins/tts).

## Architecture

- **Visual layer (`packages/core/src/core/GhostCursor.ts`)**: renders the cursor element in page coordinates, placed on the page or fixed to the screen.
- **Engine and queue (`packages/core/src/core/Cursor.ts`)**: a chainable, promise-based action queue with `.hover()`, `.click()`, `.type()` and more, plus humanized animation timing.
- **Event dispatcher (`packages/core/src/core/EventDispatcher.ts`)**: reproduces the `PointerEvent` and `MouseEvent` sequence of a real mouse, marks hovered elements with the `actor-hover` class, and works around React 16+'s value setter so `input` and `change` events register.
- **Math utilities (`packages/core/src/core/utils.ts`)**: Bezier paths for humanized movement.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security issue, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
