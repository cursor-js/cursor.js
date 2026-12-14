---
'@cursor.js/core': minor
---

The default cursors of `ThemePlugin` are dark with a light outline instead of neon green, so they fit more products and are visible on any background. To keep the green, pass the colors:

```ts
const colors = { primary: '#00FF26', outline: '#272727' };

new ThemePlugin({
  default: ThemePlugin.cursors.default({ colors }),
  pointer: ThemePlugin.cursors.pointer({ colors }),
  text: ThemePlugin.cursors.text({ colors }),
});
```

Bundlers can now leave out the parts you do not use. An app that only uses `Cursor` gets 3 KB less.
