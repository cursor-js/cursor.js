---
'@cursor.js/core': minor
---

`SpeechPlugin` can narrate with any voice: pass TTS providers in the new `tts` option and they are tried in order before the browser voice. Adds `ttsEndpoint()` for your own endpoint, `ttsStatic()` for pre-generated files, `createSpeechKey()`, and the `voice`, `fallback` and `timeout` options. A destroyed cursor now also stops its narration.
