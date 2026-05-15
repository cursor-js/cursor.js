---
'@cursor.js/pro': patch
---

Fix Gemini TTS CDN availability checks so cached audio playback still works when HEAD responses are unreliable behind a proxied Blob storage setup.
