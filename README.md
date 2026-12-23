# cursor.js

**Give your page a second cursor.** cursor.js moves, clicks and types on your real interface, like a person would. Use it for product demos, guided tours, and to show what an AI agent is doing.

[Website](https://cursor-js.vercel.app) | [Docs](https://cursor-js.vercel.app/docs) | [npm](https://www.npmjs.com/package/@cursor.js/core) | [Discussions](https://github.com/cursor-js/cursor.js/discussions)

![A cursor opens a dialog, types an email address, picks a role and sends the invitation](.github/assets/demo.gif)

## Quick start

```bash
npm install @cursor.js/core
```

```ts
import { Cursor, SayPlugin, ThemePlugin } from '@cursor.js/core';

const cursor = new Cursor();
cursor.use(new ThemePlugin()).use(new SayPlugin());

cursor
  .type('#email', 'ada@example.com')
  .click('#invite')
  .waitFor('.toast')
  .say('The invitation is on its way.');
```

The steps run one after another. To go on when they are done, use `await cursor.finished`.

No build step? Load it from a CDN:

```html
<script type="module">
  import { Cursor } from 'https://esm.sh/@cursor.js/core';

  new Cursor().click('#start');
</script>
```

## Why it feels real

- **It uses the page, not a recording of it.** The cursor sends the same sequence of pointer and mouse events as a real mouse and fills in fields so that React, Vue, Angular and plain HTML all notice.
- **It moves like a hand.** Paths are slightly curved, and far or small targets take longer to reach.
- **It keeps its place.** When the page scrolls or the layout shifts, the cursor stays on its element.
- **It respects people.** With reduced motion turned on, it glides calmly in a straight line.

## Packages

| Package                                    | What it is for                                                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| [`@cursor.js/core`](packages/core)         | The cursor, its steps and the basic plugins. No dependencies, any framework.                                          |
| [`@cursor.js/plugins`](packages/plugins)   | Trail, particles, outline, spotlight, floating bubbles, steps that wait for the visitor, and more cursor themes.      |
| [`@cursor.js/remotion`](packages/remotion) | The same cursor in videos that you render with [Remotion](https://www.remotion.dev). The video above is made with it. |
| [`@cursor.js/tts`](packages/tts)           | The server side of narration: Gemini, OpenAI or Vercel AI Gateway, with caches.                                       |

There is also a [React player](https://cursor-js.vercel.app/docs/ui/react) with play and pause buttons that you install with shadcn, and a [skill](https://cursor-js.vercel.app/docs/skill) that teaches coding agents to write sequences.

## Plugins

Turn on what the scene needs with `cursor.use(...)`.

| Plugin                                                                                                                                                                                 | What it adds                                        | Package   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------- |
| [Theme](https://cursor-js.vercel.app/docs/plugins/theme)                                                                                                                               | Arrow, hand and text cursors, chosen by the element | `core`    |
| [Say](https://cursor-js.vercel.app/docs/plugins/say)                                                                                                                                   | A bubble next to the cursor, or subtitles           | `core`    |
| [Speech](https://cursor-js.vercel.app/docs/plugins/speech)                                                                                                                             | Reads the lines aloud, with any voice service       | `core`    |
| [Prompt](https://cursor-js.vercel.app/docs/plugins/prompt)                                                                                                                             | Asks the visitor a question                         | `core`    |
| [Ripple](https://cursor-js.vercel.app/docs/plugins/ripple), [Indicator](https://cursor-js.vercel.app/docs/plugins/indicator), [Sound](https://cursor-js.vercel.app/docs/plugins/sound) | Make clicks and keys visible and audible            | `core`    |
| [Logging](https://cursor-js.vercel.app/docs/plugins/logging)                                                                                                                           | Prints every step while you write a sequence        | `core`    |
| [Spotlight](https://cursor-js.vercel.app/docs/plugins/spotlight), [Outline](https://cursor-js.vercel.app/docs/plugins/outline)                                                         | Point at one element                                | `plugins` |
| [Wait for user](https://cursor-js.vercel.app/docs/plugins/wait-for-user)                                                                                                               | Hands the mouse to the visitor, then goes on        | `plugins` |
| [Trail](https://cursor-js.vercel.app/docs/plugins/trail), [Particle](https://cursor-js.vercel.app/docs/plugins/particle)                                                               | A line or sparks behind the cursor                  | `plugins` |
| [Floating](https://cursor-js.vercel.app/docs/plugins/floating)                                                                                                                         | Keeps bubbles inside the window                     | `plugins` |

You can also [write your own](https://cursor-js.vercel.app/docs/plugins/custom-plugins).

## In a video

```tsx
import { CursorStage, cursorScript } from '@cursor.js/remotion';

const script = cursorScript().click('#invite').type('#email', 'grace@example.com').click('#send');

<CursorStage script={script}>
  <Members />
</CursorStage>;
```

The package finds the buttons in your React components, so you never measure positions or set keyframes. See [the docs](https://cursor-js.vercel.app/docs/remotion). Remotion has [its own license](https://www.remotion.dev/license) and is free for individuals and small teams.

## What it is not

cursor.js runs inside a page. It cannot open other websites, and browsers mark its events as not trusted, so it cannot do what needs a real click, such as opening a file dialog. To drive a whole browser for end-to-end tests, use a tool like Playwright.

## Contributing

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the setup, and [SECURITY.md](SECURITY.md) how to report a security issue.

## License

[MIT](LICENSE)
