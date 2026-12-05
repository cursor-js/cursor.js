---
'@cursor.js/plugins': major
---

First open-source release of the former private `@cursor.js/pro` package, now `@cursor.js/plugins` under MIT. The browser build is `dist/cursorjs-plugins.global.js` with the global `CursorJsPlugins`, and the cursor catalog exports are renamed to `cursorCatalog`, `CursorCatalog` and `CursorCatalogEntry`. The Bibata cursor themes are not included, because their artwork is licensed under GPL-3.0. `GeminiTTSPlugin` is not included: narrate with `SpeechPlugin` and a TTS provider from `@cursor.js/core` instead.
