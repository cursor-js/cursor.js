---
'@cursor.js/plugins': patch
---

- `outlineCircle()`, `outlineUnderline()` and `waitForUser()` belong to the cursor that the plugin was added to. With two cursors on a page, one moved the other.
- `next()` ends `waitForUser()`. This needs the newest `@cursor.js/core`.
- `@floating-ui/dom` is a normal dependency. It was part of the bundle and had to be installed as well, so apps that use Floating UI loaded it twice.
