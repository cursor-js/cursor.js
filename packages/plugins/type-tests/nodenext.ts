// Consumes the built package the way a Node ESM project with `moduleResolution: nodenext` does.
// Run with `pnpm --filter @cursor.js/plugins test:types` after a build.
import { Cursor } from '@cursor.js/core';
import { SpotlightPlugin, TrailPlugin, WaitForUserPlugin } from '@cursor.js/plugins';
import { macosCursor } from '@cursor.js/plugins/cursors';

const cursor = new Cursor()
  .use(new SpotlightPlugin())
  .use(new TrailPlugin())
  .use(new WaitForUserPlugin());

// Methods that plugins add to Cursor through module augmentation.
cursor.spotlight('#target').waitForUser({ target: '#confirm', event: 'click' });

const theme: string = macosCursor().html;
void theme;
cursor.outlineCircle('#title').removeSpotlight();
