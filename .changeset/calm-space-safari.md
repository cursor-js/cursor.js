---
'@cursor.js/core': patch
---

Fix `type()` in Safari: a space no longer scrolls the page, and a line break no longer submits the form by itself. Safari acts on these two keys also when a script sends them.
