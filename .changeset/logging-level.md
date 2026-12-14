---
'@cursor.js/core': minor
---

The `level` option of `LoggingPlugin` works. It existed, but the plugin ignored it. `'debug'` is the default and shows everything as before, `'info'` leaves out movements, `'warn'` shows only problems, and `'error'` only steps that failed.

The plugin also has something to say at the higher levels now: it warns about clicks on disabled and hidden elements, and writes why a step failed. Your own plugins can react to failed steps with the new `onError` hook.
