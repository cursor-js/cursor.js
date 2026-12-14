---
'@cursor.js/core': minor
---

A cursor stays usable after a step failed. The steps that wait behind the failed one are skipped as before, but steps that you add afterwards run again. Until now, one missing element stopped the cursor for good, even when you caught the error.

Also fixes targets that are functions and throw: `waitFor()` and `waitForPress()` fail instead of waiting forever, and a cursor that follows such a target reports the error once instead of 20 times a second.
