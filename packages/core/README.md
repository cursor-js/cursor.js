# @cursor.js/core

A human-like virtual cursor for interactive tutorials, demos, frontend automation and testing. It moves along Bezier curves and dispatches real DOM events (`pointerdown`, `mousedown`, `click`, `input`, …), so it works with React, Vue, Angular or plain HTML. No dependencies.

## Install

```bash
npm install @cursor.js/core
```

## Usage

```ts
import { Cursor } from '@cursor.js/core';

const cursor = new Cursor({ speed: 0.5, humanize: true });

await cursor
  .hover('#submit-btn')
  .wait(500)
  .click('#submit-btn')
  .type('.search-input', 'Hello World', { delay: 50 }).finished;
```

Actions are queued and run in order; `await` waits for the whole chain.

## Plugins

Built in: `ThemePlugin`, `IndicatorPlugin`, `RipplePlugin`, `ClickSoundPlugin`, `SoundPlugin`, `LoggingPlugin`, `SayPlugin`, `SpeechPlugin`, `PromptPlugin`.

```ts
import { Cursor, SayPlugin } from '@cursor.js/core';

const cursor = new Cursor().use(new SayPlugin());
await cursor.say('Click here to start').finished;
```

More plugins (trail, particles, outline, spotlight, floating bubbles, wait-for-user steps, cursor themes) are in [`@cursor.js/plugins`](https://www.npmjs.com/package/@cursor.js/plugins).

## Docs

https://cursor-js.vercel.app/docs

## License

MIT
