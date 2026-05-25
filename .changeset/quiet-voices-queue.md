---
'@cursor.js/pro': minor
---

Add TTS playback modes to `GeminiTTSPlugin`, defaulting narration to queued playback so consecutive generated voice lines do not overlap.

Improve `WaitForUserPlugin` panel positioning so target-based waits render below the target instead of covering it, and expose the resolved target element to FloatingPlugin-backed wait-for-user positioners.
