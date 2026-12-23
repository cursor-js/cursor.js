---
'@cursor.js/core': minor
---

- `type()` sends the events of a keyboard for every letter (`keydown`, `keypress`, `beforeinput`, `input`, `keyup`), writes into `contenteditable` elements, leaves `readonly` and `disabled` fields alone, stops at `maxlength`, and accepts `delay: 0`.
- `SoundPlugin` plays recorded mice and keyboards from a pack such as `button-sounds`: a sound for the press and the release of the button and of every key.
- The cursor finds its way to elements in shadow roots and in frames of the same origin, and can click and type there.
- Plugins get the hooks `onPress`, `onRelease`, `onKeyDown` and `onKeyUp`, and the event `next`.
