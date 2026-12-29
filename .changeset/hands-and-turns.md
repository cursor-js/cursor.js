---
'@cursor.js/core': minor
---

New steps and options:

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
