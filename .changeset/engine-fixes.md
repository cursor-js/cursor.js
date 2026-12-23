---
'@cursor.js/core': minor
---

- `say()` and `prompt()` belong to the cursor that the plugin was added to. With two cursors on a page, one used the options of the other.
- `next()` closes a `prompt()`, and `destroy()` no longer leaves its sequence hanging.
- No step starts while the cursor is paused, so `do((c) => c.pause())` stops a sequence at that point.
- A step that is added while `do()`, `if()` or `until()` runs goes to the end of the queue.
- `SoundPlugin` and `ClickSoundPlugin` stop and release their audio on `destroy()`.
- `SpeechPlugin` prefers the voice for the exact language and region, follows the `lang` of a line with the voice of the browser, and goes on in silence where the browser has no voices.
- The cursor is shown at its place without a delay, and a speech bubble that moves with it costs far less.
