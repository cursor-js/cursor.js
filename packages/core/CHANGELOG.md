# @cursor.js/core

## 1.6.0

### Minor Changes

- 000673f: New steps and options:
  - `cancel()` stops the running step, also a click on its way, and drops the steps that wait. The cursor stays and takes new steps.
  - `drag()` presses an element and lets it go on another one or after a distance, with the pointer and mouse events of a real drag.
  - `key()` presses a key or a shortcut, such as `Escape` or `Control+k`.
  - `point()` shows an element without touching it, and scrolls to it.
  - `hide()` and `show()` fade the cursor out and in.
  - The option `pressDelay` sets the time between the arrival and the press.
  - The cursor pulses gently while `waitForPress()` waits. Turn it off with `{ pulse: false }`.
  - Plugins get the hook `onMiss` and the event `cancel`.

  Closer to a real mouse and keyboard:
  - **Clicks and hovers go to what is under the cursor.** A click on a wrapper presses the button in it. When something covers the target, that gets the click, and `LoggingPlugin` warns about it. Before, the target itself always got the events, so check sequences that click behind a banner or a dialog.
  - `type()` stops and leaves the field alone when a person writes there, instead of deleting their text. The field gets one `change` event at the end, not one for every letter.
  - A pressed button no longer shows the focus ring for keyboards.
  - The page no longer scrolls for an element that is larger than the window when its middle is in view.
  - A click on a link that wraps to a second line hits the link, not the gap beside it.

## 1.5.1

### Patch Changes

- a17d0ac: Fix `type()` in Safari: a space no longer scrolls the page, and a line break no longer submits the form by itself. Safari acts on these two keys also when a script sends them.

## 1.5.0

### Minor Changes

- 67da5e1: - `say()` and `prompt()` belong to the cursor that the plugin was added to. With two cursors on a page, one used the options of the other.
  - `next()` closes a `prompt()`, and `destroy()` no longer leaves its sequence hanging.
  - No step starts while the cursor is paused, so `do((c) => c.pause())` stops a sequence at that point.
  - A step that is added while `do()`, `if()` or `until()` runs goes to the end of the queue.
  - `SoundPlugin` and `ClickSoundPlugin` stop and release their audio on `destroy()`.
  - `SpeechPlugin` prefers the voice for the exact language and region, follows the `lang` of a line with the voice of the browser, and goes on in silence where the browser has no voices.
  - The cursor is shown at its place without a delay, and a speech bubble that moves with it costs far less.
- 67da5e1: - `type()` sends the events of a keyboard for every letter (`keydown`, `keypress`, `beforeinput`, `input`, `keyup`), writes into `contenteditable` elements, leaves `readonly` and `disabled` fields alone, stops at `maxlength`, and accepts `delay: 0`.
  - `SoundPlugin` plays recorded mice and keyboards from a pack such as `button-sounds`: a sound for the press and the release of the button and of every key.
  - The cursor finds its way to elements in shadow roots and in frames of the same origin, and can click and type there.
  - Plugins get the hooks `onPress`, `onRelease`, `onKeyDown` and `onKeyUp`, and the event `next`.
- 175d6ec: `createHumanPath()` takes a source of randomness as its last argument, so a path can be repeated. `cursorTypeFor(element)` is exported: it tells whether a theme shows the arrow, the hand or the text cursor for an element, and it now picks the text cursor for elements with `cursor: text`.

### Patch Changes

- b3cd161: The website moved to https://cursor-js.vercel.app. The links in the READMEs, in `package.json` and in the console warning point there.

## 1.4.0

### Minor Changes

- d7ea559: The `level` option of `LoggingPlugin` works. It existed, but the plugin ignored it. `'debug'` is the default and shows everything as before, `'info'` leaves out movements, `'warn'` shows only problems, and `'error'` only steps that failed.

  The plugin also has something to say at the higher levels now: it warns about clicks on disabled and hidden elements, and writes why a step failed. Your own plugins can react to failed steps with the new `onError` hook.

## 1.3.0

### Minor Changes

- 1f3c900: A cursor stays usable after a step failed. The steps that wait behind the failed one are skipped as before, but steps that you add afterwards run again. Until now, one missing element stopped the cursor for good, even when you caught the error.

  Also fixes targets that are functions and throw: `waitFor()` and `waitForPress()` fail instead of waiting forever, and a cursor that follows such a target reports the error once instead of 20 times a second.

## 1.2.1

### Patch Changes

- 467c12a: `startPoint: null` starts at the center of the viewport again. Since 1.2.0 it threw an error, for example when `document.querySelector()` did not find the element. The type allows `null` now.

## 1.2.0

### Minor Changes

- 011dfdb: Targets can be functions and places without an element.
  - `hover()`, `move()`, `waitFor()` and `startPoint` accept a function that returns a box, and objects with `getBoundingClientRect()` such as the virtual elements of Floating UI. The cursor can point at a control inside an iframe or a mark on a canvas and stays on it when it moves. What is below gets no events, so you can also show a control without opening its tooltip or submenu.
  - All steps accept a function that returns an element. It is called when the step runs.
  - The cursor now follows its target for any layout change when no step is running. Before, it only noticed scrolling and resizing then.
  - When a target is hidden or removed before the cursor leaves, the cursor stays where it is instead of going to the top left corner of the window, and `click()` does not press.

## 1.1.0

### Minor Changes

- 82a16d9: The default cursors of `ThemePlugin` are dark with a light outline instead of neon green, so they fit more products and are visible on any background. To keep the green, pass the colors:

  ```ts
  const colors = { primary: '#00FF26', outline: '#272727' };

  new ThemePlugin({
    default: ThemePlugin.cursors.default({ colors }),
    pointer: ThemePlugin.cursors.pointer({ colors }),
    text: ThemePlugin.cursors.text({ colors }),
  });
  ```

  Bundlers can now leave out the parts you do not use. An app that only uses `Cursor` gets 3 KB less.

### Patch Changes

- a0f5932: Export the types `WaitForOptions`, `CursorStartPoint`, `CursorEvent`, `EventCallback`, `GhostCursorOptions` and `PointerPosition`.

## 1.0.0

### Major Changes

- 821c413: A cursor is not a promise any more. `await cursor.click('#save')` goes on at once; use `await cursor.click('#save').finished`. The same goes for `cursor.then()` and for a cursor in `Promise.all()`.

  This makes it possible to return a cursor from an `async` function, where the caller used to get `undefined`. The cursor writes a warning to the console when code still waits for it while steps are running. `finished` exists since 0.10.4, so you can change your code before you update.

## 0.10.4

### Patch Changes

- 5600fb1: New `cursor.finished`: a promise that resolves when every step so far is done and rejects when one fails. Use `await cursor.click('#save').finished` instead of `await cursor.click('#save')`. Waiting for the cursor itself is deprecated and will stop in version 1.0, because it makes it impossible to return a cursor from an `async` function.
- d53c555: The cursor stays on targets that move.
  - It steers towards a target that moves during its way, instead of going to the old place.
  - After it arrived it stays on the element when the page is laid out again, a panel scrolls or the window is resized.
  - It scrolls to elements that a scrolling panel hides, not only to those outside the window, and scrolls without animation for people who prefer reduced motion.
  - New `position: 'fixed'` option that keeps the cursor on the screen like a real mouse, for pages where the `<body>` has an offset or scrolls itself. Bubbles and ripples go along.
  - New `zIndex` option.
  - Plugins can place their elements like the cursor with `cursor.cursor.place()`.

- c756f8f: New steps that wait for the page and for the person:
  - `waitFor(target, { state, timeout })` waits until an element is visible, is in the page, or is gone, and fails with a clear error after 10 seconds by default.
  - `waitForPress(target)` shows a control and waits until the person presses it with a mouse, touch or keyboard. It also hears presses of menus and selects that never end in a `click`, and presses that come before the cursor arrives.
  - `waitForEvent()` now waits for an element that is not in the page yet. Before, it logged a warning and went on at once.
  - `next()` skips all of these waits.
  - Plugins can use `cursor.listenForPress()`.

## 0.10.3

### Patch Changes

- b26fdc8: `hover()` and `click()` now fire the events of a real mouse, in Chrome's order. Menus, selects, tooltips and hover cards from libraries such as Radix UI, React Aria and Headless UI react to the cursor.
  - Pointer events come with every mouse event, and a click holds the button down for a moment.
  - When the page cancels `pointerdown`, mouse events and the focus change are skipped. Disabled controls receive no click, and a click on an empty place takes focus away from the active field.
  - `mouseenter` and `mouseleave` no longer bubble. They reach each element that is entered or left, so `onMouseLeave` of a menu does not run while the cursor moves inside it.
  - A selector with several matches goes to the first visible one instead of the first one. Plugins can use the new `cursor.findElement()` for the same choice.
  - New `EventDispatcher.press()` and `EventDispatcher.movePointer()`.

## 0.10.2

### Patch Changes

- d2807b9: Moves now take time instead of steps. A move lasts about 0.3 to 0.8 seconds at `speed: 1` depending on the distance, so crossing a wide screen no longer takes several seconds; `speed` still multiplies the pace.
  - New `moveDuration` option: an exact time in milliseconds, or a function of the distance.
  - New `reducedMotion` option (`'auto'` by default): when the system asks for reduced motion the cursor makes a short, straight glide instead of a curve.
  - Sequences no longer stall in background tabs, where animation frames stop.
  - `next()` during a move now lands on the target, and moving to where the cursor already is takes no time.
  - New `createHumanPath()` export: a human path you can sample by progress. `generateHumanPath()` is unchanged.

## 0.10.1

### Patch Changes

- f29be62: Remove the `./cursor.css` export. It pointed to a file the package never shipped, so importing it always failed; the cursor sets its own inline styles.
- a80a6ed: Types now resolve in projects that use `moduleResolution: "nodenext"`: the declaration files use explicit `.js` paths instead of extensionless and folder imports. Plugin authors can add methods to `Cursor` by augmenting the new types-only entry `@cursor.js/core/augment`, the module that declares the class.

## 0.10.0

### Minor Changes

- 482a066: `SpeechPlugin` can narrate with any voice: pass TTS providers in the new `tts` option and they are tried in order before the browser voice. Adds `ttsEndpoint()` for your own endpoint, `ttsStatic()` for pre-generated files, `createSpeechKey()`, and the `voice`, `fallback` and `timeout` options. A destroyed cursor now also stops its narration.

### Patch Changes

- 116a50c: Declare the MIT license, add a README and LICENSE to the package, publish only `dist`, and export `./package.json`.

## 0.9.0

### Minor Changes

- 538c76a: Add `startPoint` support to `Cursor` so new cursor instances can spawn from an element, selector, or explicit coordinates instead of flashing from the top-left corner. New cursors now also fade in from their initial position, and UI examples such as `CursorPlayer` can pass the clicked trigger element directly into the core API.
- 4b35922: Add speech playback modes to `SpeechPlugin`, defaulting narration to queued playback so consecutive speech requests do not overlap.

### Patch Changes

- 8dda5e8: Stop destroying cursors from letting in-flight typing and queued interactions continue after the player is stopped.
- 422640e: Allow `SpeechPlugin` to provide browser narration fallback for Gemini TTS requests without causing duplicate speech when both plugins are installed.

## 0.8.0

### Minor Changes

- a96913a: feat: let core plugins use an optional floating provider

  SayPlugin and PromptPlugin can now resolve their positioners from an installed
  floating plugin provider while keeping the existing built-in positioning
  behavior when no provider is present.

- d2b6e93: feat: add customizable positioners for SayPlugin and PromptPlugin

  SayPlugin and PromptPlugin now support custom positioners for advanced popup placement while keeping a dependency-free default behavior.

- 6c33516: feat: add built-in ThemePlugin cursor factories

  ThemePlugin now exposes built-in configurable cursor factories via `ThemePlugin.cursors.default()`, `pointer()`, and `text()`, and the default theme is sourced from those factories.

### Patch Changes

- 85bb178: fix: correct the built-in pointer cursor hotspot

  The built-in ThemePlugin pointer cursor now uses the intended hotspot offset so clicks and hover states align with the visible tip.

- 55278f5: fix: clean up speech plugin listeners when toggling docs demo plugins

  SpeechPlugin now unsubscribes from `speech_requested` when removed so repeated toggles do not stack duplicate speech handlers. The docs settings demo also keeps mutually exclusive speech and interaction plugin variants in sync.

## 0.7.1

### Patch Changes

- 1cdf649: chore: test npm provenance publishing

## 0.7.0

### Minor Changes

- 1a5e355: feat: add code-review and grill-me AI skills
- 04f4d27: feat: add `PromptPlugin` with customizable UI, and introduce asynchronous event emitter (`emitAsync`) for seamless speech integration with plugins like `SayPlugin` and `SpeechPlugin`.

### Patch Changes

- 4a0e15b: Refactor docs landing page controls into a floating player component.
- 7f0d3c4: fix: increase ripple plugin z-index so click effects aren't hidden behind regular page elements
- e69d178: fix: prevent native scroll on element focus to avoid iframe scroll jump
- 33de33f: fix: Add natural hesitation delay between click and input typing to allow visual effects to render
- 7aa5fc4: feat: integrate Particle plugin into core API and docs landing page

## 0.6.1

### Patch Changes

- f54e3ef: fix: stop typing sound automatically when typing ends and loop it out during long typing sequences

## 0.6.0

### Minor Changes

- dd7f01f: Add SayPlugin for visual speech bubbles and SpeechPlugin for Web Speech API synthesis
  - **SayPlugin**: Display speech bubbles with configurable positions (cursor, subtitle, bottom, center)
  - **SpeechPlugin**: Text-to-speech using Web Speech API with customizable voice, rate, pitch, volume
  - Both plugins expose hooks (onBeforeSay, onAfterSay) for extensibility
  - Demo page updated with toggleable Speech and Say plugin settings

## 0.5.0

### Minor Changes

- 8f8eb9b: - feat: Implemented ThemePlugin for automatic cursor theme switching.
  - feat(core): Reset hover state and trigger mouseleave when the cursor moves away.
- a92032b: Added dynamic plugin enable/disable toggle capabilities and options configuration for Cursor demo page, along with dynamically reactive updates in RipplePlugin for settings.

## 0.4.0

### Minor Changes

- 6b9e045: feat(core): introduce `.setState()` and `onStateChange` for dynamic plugin responsiveness

  Added the `.setState()` method to the Cursor queue and introduced the `onStateChange` lifecycle hook in `CursorPlugin`. This allows state changes (like cursor size or colors) to be sequenced properly and enables plugins (like `RipplePlugin`) to dynamically react to state modifications mid-animation.

## 0.3.0

### Minor Changes

- 8c72e97: feat(plugin): add configurable RipplePlugin to create a ripple visual effect on click

## 0.2.0

### Minor Changes

- 1be3725: Added flow control functionality with `pause()`, `stop()`, `next()`, and `waitForEvent()` methods to Cursor.js for seamlessly pausing and resuming action queues.
- 159d697: Added `.if()`, `.do()`, and `.until()` methods for robust sub-queue flow control. This prevents deadlocks and enables automated UI synchronization inside chains (like waiting for carousels or checking input values before typing).

## 0.1.0

### Minor Changes

- 46247a0: Added `setSize` and teleportation `move` methods to the `Cursor` class to allow programmatic scaling and absolute positioning. Updated `GhostCursor` to support `scale` via CSS transform.
- b4c96d9: refactor(core): introduce modular plugin architecture with hooks and custom sound support
- 3e1f5aa: Extract the built-in showIndicator feature into a standalone IndicatorPlugin.

### Patch Changes

- 43be629: refactor: move demo code to apps/docs and clean up style.css
