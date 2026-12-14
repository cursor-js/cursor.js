---
'@cursor.js/core': patch
---

The cursor stays on targets that move.

- It steers towards a target that moves during its way, instead of going to the old place.
- After it arrived it stays on the element when the page is laid out again, a panel scrolls or the window is resized.
- It scrolls to elements that a scrolling panel hides, not only to those outside the window, and scrolls without animation for people who prefer reduced motion.
- New `position: 'fixed'` option that keeps the cursor on the screen like a real mouse, for pages where the `<body>` has an offset or scrolls itself. Bubbles and ripples go along.
- New `zIndex` option.
- Plugins can place their elements like the cursor with `cursor.cursor.place()`.
