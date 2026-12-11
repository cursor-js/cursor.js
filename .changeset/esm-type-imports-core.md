---
'@cursor.js/core': minor
---

Types now resolve in projects that use `moduleResolution: "nodenext"`: the declaration files use explicit `.js` paths instead of extensionless and folder imports. Plugin authors can add methods to `Cursor` by augmenting the new types-only entry `@cursor.js/core/augment`, the module that declares the class.
