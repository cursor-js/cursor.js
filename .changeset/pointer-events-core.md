---
'@cursor.js/core': patch
---

`hover()` and `click()` now fire the events of a real mouse, in Chrome's order. Menus, selects, tooltips and hover cards from libraries such as Radix UI, React Aria and Headless UI react to the cursor.

- Pointer events come with every mouse event, and a click holds the button down for a moment.
- When the page cancels `pointerdown`, mouse events and the focus change are skipped. Disabled controls receive no click, and a click on an empty place takes focus away from the active field.
- `mouseenter` and `mouseleave` no longer bubble. They reach each element that is entered or left, so `onMouseLeave` of a menu does not run while the cursor moves inside it.
- A selector with several matches goes to the first visible one instead of the first one. Plugins can use the new `cursor.findElement()` for the same choice.
- New `EventDispatcher.press()` and `EventDispatcher.movePointer()`.
