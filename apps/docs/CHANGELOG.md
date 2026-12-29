# docs

## 0.5.17

### Patch Changes

- Updated dependencies [000673f]
- Updated dependencies [97fc438]
  - @cursor.js/core@1.6.0
  - @cursor.js/plugins@1.0.7

## 0.5.16

### Patch Changes

- Updated dependencies [a17d0ac]
  - @cursor.js/core@1.5.1
  - @cursor.js/plugins@1.0.6

## 0.5.15

### Patch Changes

- Updated dependencies [67da5e1]
- Updated dependencies [b3cd161]
- Updated dependencies [033f644]
- Updated dependencies [67da5e1]
- Updated dependencies [175d6ec]
  - @cursor.js/core@1.5.0
  - @cursor.js/plugins@1.0.6

## 0.5.14

### Patch Changes

- Updated dependencies [d7ea559]
  - @cursor.js/core@1.4.0
  - @cursor.js/plugins@1.0.5

## 0.5.13

### Patch Changes

- Updated dependencies [1f3c900]
  - @cursor.js/core@1.3.0
  - @cursor.js/plugins@1.0.5

## 0.5.12

### Patch Changes

- Updated dependencies [467c12a]
  - @cursor.js/core@1.2.1
  - @cursor.js/plugins@1.0.5

## 0.5.11

### Patch Changes

- Updated dependencies [011dfdb]
  - @cursor.js/core@1.2.0
  - @cursor.js/plugins@1.0.5

## 0.5.10

### Patch Changes

- Updated dependencies [a0f5932]
- Updated dependencies [82a16d9]
- Updated dependencies [82a16d9]
- Updated dependencies [82a16d9]
  - @cursor.js/core@1.1.0
  - @cursor.js/plugins@1.0.5
  - @cursor.js/tts@0.1.2

## 0.5.9

### Patch Changes

- Updated dependencies [821c413]
- Updated dependencies [821c413]
  - @cursor.js/core@1.0.0
  - @cursor.js/plugins@1.0.4

## 0.5.8

### Patch Changes

- Updated dependencies [5600fb1]
- Updated dependencies [d53c555]
- Updated dependencies [d53c555]
- Updated dependencies [c756f8f]
- Updated dependencies [c756f8f]
  - @cursor.js/core@0.10.4
  - @cursor.js/plugins@1.0.3

## 0.5.7

### Patch Changes

- Updated dependencies [b26fdc8]
- Updated dependencies [b26fdc8]
  - @cursor.js/core@0.10.3
  - @cursor.js/plugins@1.0.2

## 0.5.6

### Patch Changes

- Updated dependencies [d2807b9]
  - @cursor.js/core@0.10.2

## 0.5.5

### Patch Changes

- Updated dependencies [f29be62]
- Updated dependencies [a80a6ed]
- Updated dependencies [a80a6ed]
- Updated dependencies [f4ca601]
  - @cursor.js/core@0.10.1
  - @cursor.js/plugins@1.0.1
  - @cursor.js/tts@0.1.1

## 0.5.4

### Patch Changes

- afad5ef: Add CORS preflight support to the Gemini TTS API and expire stale pending TTS requests after seven days.
- Updated dependencies [116a50c]
- Updated dependencies [62943b5]
- Updated dependencies [482a066]
- Updated dependencies [524d63e]
- Updated dependencies [6798b60]
  - @cursor.js/core@0.10.0
  - @cursor.js/plugins@1.0.0
  - @cursor.js/tts@0.1.0

## 0.5.3

### Patch Changes

- Updated dependencies [538c76a]
- Updated dependencies [4b35922]
- Updated dependencies [8dda5e8]
- Updated dependencies [422640e]
  - @cursor.js/core@0.9.0

## 0.5.2

### Patch Changes

- Updated dependencies [a96913a]
- Updated dependencies [d2b6e93]
- Updated dependencies [85bb178]
- Updated dependencies [55278f5]
- Updated dependencies [6c33516]
  - @cursor.js/core@0.8.0

## 0.5.1

### Patch Changes

- Updated dependencies [1cdf649]
  - @cursor.js/core@0.7.1

## 0.5.0

### Minor Changes

- 614a887: Add installation commands to the landing page under Run Live Demo section.
- 8d93601: feat: add a simple footer to the docs layout
- 7aa5fc4: feat: integrate Particle plugin into core API and docs landing page

### Patch Changes

- b2cbb52: fix: prevent iframe scroll in ClientPage
- ec21fc9: feat: add interactive sandbox environment to landing page
- Updated dependencies [4a0e15b]
- Updated dependencies [1a5e355]
- Updated dependencies [7f0d3c4]
- Updated dependencies [e69d178]
- Updated dependencies [33de33f]
- Updated dependencies [7aa5fc4]
- Updated dependencies [04f4d27]
  - @cursor.js/core@0.7.0

## 0.4.2

### Patch Changes

- b98772c: Fix React hydration errors in docs layout by using semantic tags and providing a unique key to patched tree nodes.
- 158e0a7: fix: allow docs to be versioned to prevent changeset action from crashing with empty commits
- af89556: Style pro plugins with orange gem icon

## 0.4.1

### Patch Changes

- 012034f: Apply Fumadocs Notebook layout for documentation and Home layout for the index page.
  - Converted `DocsLayout` to use the Fumadocs `notebook` layout
  - Created `(home)` route group and implemented `HomeLayout`
  - Moved index page logic to `ClientPage.tsx` within the `(home)` directory

## 0.4.0

### Minor Changes

- e41896a: Add Fumadocs integration and create Core API documentation pages.

### Patch Changes

- 728a09c: Add missing comprehensive core API documentation pages (Cursor options, pause, next, setState, format, use, waitForEvent, type, move).
- 3ac5ff3: Add Shadcn InputGroup component to handle speed, color, duration, and size settings
- 7c1e16c: Add comprehensive documentation pages and interactive demos for all core plugins (ClickSound, Indicator, Logging, Ripple, Theme, and Custom Plugins).
- 3373ac5: Added hover card iframes with distinct visual demos for plugins: Ripple, Indicator, ClickSound, Logging.
- a92032b: Added dynamic plugin enable/disable toggle capabilities and options configuration for Cursor demo page, along with dynamically reactive updates in RipplePlugin for settings.
- Updated dependencies [8f8eb9b]
- Updated dependencies [a92032b]
  - @cursor.js/core@0.5.0

## 0.3.1

### Patch Changes

- Updated dependencies [6b9e045]
  - @cursor.js/core@0.4.0

## 0.3.0

### Minor Changes

- 8c72e97: feat(plugin): add configurable RipplePlugin to create a ripple visual effect on click

### Patch Changes

- Updated dependencies [8c72e97]
  - @cursor.js/core@0.3.0

## 0.2.0

### Minor Changes

- 1be3725: Added flow control functionality with `pause()`, `stop()`, `next()`, and `waitForEvent()` methods to Cursor.js for seamlessly pausing and resuming action queues.

### Patch Changes

- Updated dependencies [1be3725]
- Updated dependencies [159d697]
  - @cursor.js/core@0.2.0

## 0.1.1

### Patch Changes

- 3e1f5aa: Extract the built-in showIndicator feature into a standalone IndicatorPlugin.
- Updated dependencies [46247a0]
- Updated dependencies [b4c96d9]
- Updated dependencies [3e1f5aa]
- Updated dependencies [43be629]
  - @cursor.js/core@0.1.0
