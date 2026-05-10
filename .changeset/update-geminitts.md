---
"@cursor.js/pro": patch
---

refactor: migrate `GeminiTTSPlugin` from intercepting `SayPlugin.onBeforeSay` to the new `emitAsync` event (`speech_requested`) allowing unified speech triggering from multiple plugins.
