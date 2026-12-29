# @cursor.js/plugins

## 1.0.7

### Patch Changes

- 97fc438: The panel of `waitForUser()` goes away when the sequence ends with `cancel()`.

## 1.0.6

### Patch Changes

- b3cd161: The website moved to https://cursor-js.vercel.app. The links in the READMEs, in `package.json` and in the console warning point there.
- 033f644: - `outlineCircle()`, `outlineUnderline()` and `waitForUser()` belong to the cursor that the plugin was added to. With two cursors on a page, one moved the other.
  - `next()` ends `waitForUser()`. This needs the newest `@cursor.js/core`.
  - `@floating-ui/dom` is a normal dependency. It was part of the bundle and had to be installed as well, so apps that use Floating UI loaded it twice.

## 1.0.5

### Patch Changes

- 82a16d9: Importing one cursor from `@cursor.js/plugins/cursors` no longer brings all of them into your bundle: 3.6 KB instead of 40 KB for one cursor.

## 1.0.4

### Patch Changes

- 821c413: Support `@cursor.js/core` 1.x next to 0.10.4 and later.

## 1.0.3

### Patch Changes

- d53c555: Trails and particles support the new `position: 'fixed'` option of the cursor.
- c756f8f: `waitForUser({ event: 'press' })` resumes on any press of the target with a mouse, touch or keyboard. Use it instead of `'click'` for menus and selects, which often open without a click.
- Updated dependencies [5600fb1]
- Updated dependencies [d53c555]
- Updated dependencies [c756f8f]
  - @cursor.js/core@0.10.4

## 1.0.2

### Patch Changes

- b26fdc8: `spotlight()`, `outlineCircle()`, `outlineUnderline()` and `waitForUser()` use the first visible match of a selector, like the cursor does.
- Updated dependencies [b26fdc8]
  - @cursor.js/core@0.10.3

## 1.0.1

### Patch Changes

- a80a6ed: `waitForUser()`, `spotlight()`, `removeSpotlight()`, `outlineCircle()` and `outlineUnderline()` are now visible on `Cursor` in TypeScript, and the declaration files resolve under `moduleResolution: "nodenext"`.
- Updated dependencies [f29be62]
- Updated dependencies [a80a6ed]
  - @cursor.js/core@0.10.1

## 1.0.0

### Major Changes

- 62943b5: First open-source release of the former private `@cursor.js/pro` package, now `@cursor.js/plugins` under MIT. The browser build is `dist/cursorjs-plugins.global.js` with the global `CursorJsPlugins`, and the cursor catalog exports are renamed to `cursorCatalog`, `CursorCatalog` and `CursorCatalogEntry`. The Bibata cursor themes are not included, because their artwork is licensed under GPL-3.0. `GeminiTTSPlugin` is not included: narrate with `SpeechPlugin` and a TTS provider from `@cursor.js/core` instead.

### Patch Changes

- Updated dependencies [116a50c]
- Updated dependencies [482a066]
  - @cursor.js/core@0.10.0

This package was published privately as `@cursor.js/pro` until 3.1.0. The entries below are its history.

## 3.1.0

### Minor Changes

- 0237aef: Queue uncached Gemini TTS narration for dashboard approval, fall back to `SpeechPlugin` when a license key is missing, and show a collapsible notification panel for license and approval actions.

## 3.0.0

### Major Changes

- 270d5e6: feat: replace per-plugin floating wrappers with FloatingPlugin

  Adds a single FloatingPlugin that provides Floating UI positioners for say,
  prompt, and wait-for-user flows.

  Breaking change:
  - remove FloatingSayPlugin
  - remove FloatingPromptPlugin
  - remove FloatingWaitForUserPlugin

  Use FloatingPlugin together with SayPlugin, PromptPlugin, and WaitForUserPlugin
  instead.

### Minor Changes

- a541a3c: feat: load Gemini TTS audio from the Cursor CDN before falling back to API generation
- cb10ffe: feat: add FloatingSayPlugin and FloatingPromptPlugin

  Adds Floating UI powered speech bubble and prompt positioning plugins, plus helper positioners for integrating the same behavior into the core plugins directly.

- 8162b49: feat: add ParticlePlugin for emitting minimal scatter particles on click
- 503adda: feat: add pro cursor catalog exports

  Expose Pro cursor assets through `@cursor.js/pro/cursors` with grouped catalog metadata, configurable presets, and normalized cursor packaging for docs integration.

- da53073: Add TTS playback modes to `GeminiTTSPlugin`, defaulting narration to queued playback so consecutive generated voice lines do not overlap.

  Improve `WaitForUserPlugin` panel positioning so target-based waits render below the target instead of covering it, and expose the resolved target element to FloatingPlugin-backed wait-for-user positioners.

- 0aedb0b: Added OutlinePlugin to draw geometric shapes (circles and underlines) around target elements to draw user attention.
- 4ebc4f2: feat: add SpotlightPlugin and floating wait-for-user handoff plugins

  Adds SpotlightPlugin for reusable target highlighting, expands WaitForUserPlugin with speech/TTS-aware handoff flows, and introduces FloatingWaitForUserPlugin plus a helper positioner for Floating UI based panel placement.

### Patch Changes

- f0b8098: feat: Add onPause and onResume hooks to GeminiTTSPlugin to halt and continue audio playback on global pause trigger
- ec9fdef: Fix Gemini TTS CDN availability checks so cached audio playback still works when HEAD responses are unreliable behind a proxied Blob storage setup.
- 3224d37: fix Gemini TTS plugin cleanup so repeated plugin toggles do not stack duplicate audio playback handlers.
- 5232050: Change default thickness of TrailPlugin to 7
- 3eb11f9: fix(tts): utilize https for api endpoint to prevent mixed content
- 9e4f586: refactor: migrate `GeminiTTSPlugin` from intercepting `SayPlugin.onBeforeSay` to the new `emitAsync` event (`speech_requested`) allowing unified speech triggering from multiple plugins.

## 2.0.0

### Patch Changes

- Updated dependencies [538c76a]
- Updated dependencies [4b35922]
- Updated dependencies [8dda5e8]
  - @cursor.js/core@0.9.0

## 1.0.0

### Patch Changes

- Updated dependencies [538c76a]
- Updated dependencies [4b35922]
- Updated dependencies [8dda5e8]
  - @cursor.js/core@0.9.0
