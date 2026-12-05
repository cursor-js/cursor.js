# @cursor.js/plugins

Extra plugins for [`@cursor.js/core`](https://www.npmjs.com/package/@cursor.js/core). Formerly the private `@cursor.js/pro` package, now free and MIT-licensed.

| Plugin              | What it does                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `TrailPlugin`       | A trailing effect that follows the cursor across the screen.                              |
| `ParticlePlugin`    | A small particle burst on clicks.                                                         |
| `OutlinePlugin`     | Draws circles and lines around target elements to draw attention.                         |
| `SpotlightPlugin`   | Highlights one target, with an optional dimmed backdrop.                                  |
| `FloatingPlugin`    | One Floating UI provider to position `SayPlugin`, `PromptPlugin` and `WaitForUserPlugin`. |
| `WaitForUserPlugin` | Pauses the script, hands control to the person, and resumes on a real interaction.        |

Cursor themes (Figma-, macOS-, Windows-style arrows, pointers and text beams) are exported from `@cursor.js/plugins/cursors`.

## Install

```bash
npm install @cursor.js/core @cursor.js/plugins
# FloatingPlugin also needs:
npm install @floating-ui/dom
```

## Usage

```ts
import { Cursor } from '@cursor.js/core';
import { SpotlightPlugin, WaitForUserPlugin } from '@cursor.js/plugins';

const cursor = new Cursor();
cursor.use(new SpotlightPlugin());
cursor.use(new WaitForUserPlugin());

await cursor.click('#delete-button').waitForUser({
  target: '#confirm-delete',
  event: 'click',
  message: 'Your turn: confirm the deletion to continue.',
  spotlight: true,
});
```

### Without a bundler

`dist/cursorjs-plugins.global.js` (also served by unpkg and jsDelivr) exposes `window.CursorJsPlugins`. Load `@cursor.js/core`'s UMD build first; it provides `window.Cursor`.

## Docs

https://cursorjs.com/docs

## License

MIT for the code. The cursor artwork in `src/assets` is not covered yet; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
