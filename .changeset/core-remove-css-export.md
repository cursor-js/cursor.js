---
'@cursor.js/core': patch
---

Remove the `./cursor.css` export. It pointed to a file the package never shipped, so importing it always failed; the cursor sets its own inline styles.
