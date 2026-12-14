---
'@cursor.js/core': major
---

A cursor is not a promise any more. `await cursor.click('#save')` goes on at once; use `await cursor.click('#save').finished`. The same goes for `cursor.then()` and for a cursor in `Promise.all()`.

This makes it possible to return a cursor from an `async` function, where the caller used to get `undefined`. The cursor writes a warning to the console when code still waits for it while steps are running. `finished` exists since 0.10.4, so you can change your code before you update.
