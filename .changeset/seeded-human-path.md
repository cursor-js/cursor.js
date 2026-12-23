---
'@cursor.js/core': minor
---

`createHumanPath()` takes a source of randomness as its last argument, so a path can be repeated. `cursorTypeFor(element)` is exported: it tells whether a theme shows the arrow, the hand or the text cursor for an element, and it now picks the text cursor for elements with `cursor: text`.
