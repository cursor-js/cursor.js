---
'@cursor.js/core': patch
---

`startPoint: null` starts at the center of the viewport again. Since 1.2.0 it threw an error, for example when `document.querySelector()` did not find the element. The type allows `null` now.
