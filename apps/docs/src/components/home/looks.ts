import { v1Default, v1Pointer, v1Text, type ThemePack } from '@cursor.js/core';
import {
  beamText,
  figmaCursor,
  figmaPointer,
  macosCursor,
  macosPointer,
  macosText,
  pcCursor,
  pcText,
  windows11Cursor,
  windows11Pointer,
  windows11Text,
} from '@cursor.js/plugins/cursors';

const colors = { primary: '#00FF26', outline: '#0F2A21' };

export interface Look {
  id: string;
  label: string;
  theme: ThemePack;
  /** Colors that the theme only sets on a real cursor, for the picture on the button. */
  colors?: Record<`--${string}`, string>;
  /** The theme as you would write it. */
  code: string[];
}

/** The green cursor of the logo. */
export const siteLook: Look = {
  id: 'site',
  label: 'cursor.js',
  theme: {
    default: v1Default({ colors }),
    pointer: v1Pointer({ colors }),
    text: v1Text({ colors }),
  },
  colors: { '--cursor-primary': colors.primary, '--cursor-outline': colors.outline },
  code: [
    `const colors = { primary: '#00FF26', outline: '#0F2A21' };`,
    `cursor.use(new ThemePlugin({ default: v1Default({ colors }), pointer: v1Pointer({ colors }) }));`,
  ],
};

export const LOOKS: Look[] = [
  siteLook,
  {
    id: 'macos',
    label: 'macOS',
    theme: { default: macosCursor(), pointer: macosPointer(), text: macosText() },
    code: [`cursor.use(new ThemePlugin({ default: macosCursor(), pointer: macosPointer() }));`],
  },
  {
    id: 'windows',
    label: 'Windows 11',
    theme: { default: windows11Cursor(), pointer: windows11Pointer(), text: windows11Text() },
    code: [
      `cursor.use(new ThemePlugin({ default: windows11Cursor(), pointer: windows11Pointer() }));`,
    ],
  },
  {
    id: 'figma',
    label: 'Figma',
    theme: { default: figmaCursor(), pointer: figmaPointer(), text: beamText() },
    code: [`cursor.use(new ThemePlugin({ default: figmaCursor(), pointer: figmaPointer() }));`],
  },
  {
    id: 'pc',
    label: 'Old PC',
    theme: { default: pcCursor(), text: pcText() },
    code: [`cursor.use(new ThemePlugin({ default: pcCursor(), text: pcText() }));`],
  },
];
