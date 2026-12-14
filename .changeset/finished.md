---
'@cursor.js/core': patch
---

New `cursor.finished`: a promise that resolves when every step so far is done and rejects when one fails. Use `await cursor.click('#save').finished` instead of `await cursor.click('#save')`. Waiting for the cursor itself is deprecated and will stop in version 1.0, because it makes it impossible to return a cursor from an `async` function.
