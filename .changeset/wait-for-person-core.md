---
'@cursor.js/core': patch
---

New steps that wait for the page and for the person:

- `waitFor(target, { state, timeout })` waits until an element is visible, is in the page, or is gone, and fails with a clear error after 10 seconds by default.
- `waitForPress(target)` shows a control and waits until the person presses it with a mouse, touch or keyboard. It also hears presses of menus and selects that never end in a `click`, and presses that come before the cursor arrives.
- `waitForEvent()` now waits for an element that is not in the page yet. Before, it logged a warning and went on at once.
- `next()` skips all of these waits.
- Plugins can use `cursor.listenForPress()`.
