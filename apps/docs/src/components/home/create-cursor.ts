import {
  Cursor,
  RipplePlugin,
  SayPlugin,
  ThemePlugin,
  type CursorPlugin,
  type CursorPoint,
} from '@cursor.js/core';
import { FloatingPlugin } from '@cursor.js/plugins';
import { siteLook } from './looks';

/** A bit larger than a real one, so that nobody takes it for their own. */
export const CURSOR_SIZE = 1.35;

/** The cursor of the home page, as every scene starts with it. */
export function createCursor({
  startPoint,
  look = siteLook,
  size = CURSOR_SIZE,
  plugins = [],
}: {
  startPoint: CursorPoint | null;
  look?: typeof siteLook;
  size?: number;
  plugins?: CursorPlugin[];
}): Cursor {
  const cursor = new Cursor({ speed: 0.6, size, startPoint });
  cursor.use(new ThemePlugin(look.theme));
  cursor.use(new RipplePlugin({ color: 'rgba(15, 42, 33, 0.3)', size: 60 }));
  // Beside the arrow, not under it.
  cursor.use(new FloatingPlugin({ offset: 26, crossAxisOffset: 30 }));
  cursor.use(new SayPlugin());
  plugins.forEach((plugin) => cursor.use(plugin));
  return cursor;
}
