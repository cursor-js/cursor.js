import type { ThemeCursorItem } from '@cursor.js/core';

import beamTextSvg from './assets/text-cursors/beam.svg?raw';
import bibataTextSvg from './assets/text-cursors/bibata.svg?raw';
import macosTextSvg from './assets/text-cursors/macos.svg?raw';
import pcTextSvg from './assets/text-cursors/pc.svg?raw';
import windows11TextSvg from './assets/text-cursors/windows11.svg?raw';

import bibataDarkSvg from './assets/default-cursors/bibataDark.svg?raw';
import bibataDikSvg from './assets/default-cursors/bibataDik.svg?raw';
import bibataSmoothSvg from './assets/default-cursors/bibataSmooth.svg?raw';
import figmaDefaultSvg from './assets/default-cursors/figma.svg?raw';
import figmaRijitSvg from './assets/default-cursors/figmaRijit.svg?raw';
import figmaRijitShadowSvg from './assets/default-cursors/figmaRijitShadow.svg?raw';
import figmaSmoothSvg from './assets/default-cursors/figmaSmooth.svg?raw';
import macosDefaultSvg from './assets/default-cursors/macos.svg?raw';
import macosDarkSvg from './assets/default-cursors/macosDark.svg?raw';
import pcDefaultSvg from './assets/default-cursors/pc.svg?raw';
import pcRijitSvg from './assets/default-cursors/pcRijit.svg?raw';
import pcRijitDarkSvg from './assets/default-cursors/pcRijitDark.svg?raw';
import windows11DefaultSvg from './assets/default-cursors/windows11.svg?raw';

import bibataPointerSvg from './assets/pointer-cursors/bibata.svg?raw';
import figmaPointerSvg from './assets/pointer-cursors/figma.svg?raw';
import macosPointerSvg from './assets/pointer-cursors/macos.svg?raw';
import windows11PointerSvg from './assets/pointer-cursors/windows11.svg?raw';

export type CursorSlot = 'default' | 'pointer' | 'text';

export interface CursorFactoryOptions {
  colors?: Record<string, string>;
}

export interface CursorColorPreset {
  id: string;
  label: string;
  colors: Record<string, string>;
}

export interface CursorFactoryMetadata {
  exportName: string;
  label: string;
  slot: CursorSlot;
  presets: CursorColorPreset[];
  isConfigurable: boolean;
  defaultColors: Record<string, string>;
  hotspot: ThemeCursorItem['hotspot'];
}

export interface CursorFactory extends CursorFactoryMetadata {
  (options?: CursorFactoryOptions): ThemeCursorItem;
}

export interface ProCursorCatalogEntry extends CursorFactoryMetadata {
  factory: CursorFactory;
  previewHtml: string;
}

export type ProCursorCatalog = Record<CursorSlot, ProCursorCatalogEntry[]>;

type CursorManifestEntry = {
  exportName: string;
  label: string;
  slot: CursorSlot;
  svg: string;
  hotspot: ThemeCursorItem['hotspot'];
  defaultColors?: Record<string, string>;
  presets?: CursorColorPreset[];
};

const DEFAULT_PRIMARY = '#000000';
const DEFAULT_SECONDARY = '#ffffff';

const CURSOR_BOX: Record<CursorSlot, { width: number; height: number }> = {
  default: { width: 28, height: 28 },
  pointer: { width: 30, height: 30 },
  text: { width: 18, height: 28 },
};

function presets(
  ...items: Array<[id: string, label: string, primary: string, secondary: string]>
): CursorColorPreset[] {
  return items.map(([id, label, primary, secondary]) => ({
    id,
    label,
    colors: { primary, secondary },
  }));
}

function parseSvgFrame(svg: string): { width: number; height: number } {
  const widthMatch = svg.match(/\swidth="([\d.]+)"/);
  const heightMatch = svg.match(/\sheight="([\d.]+)"/);
  const viewBoxMatch = svg.match(/\sviewBox="([^"]+)"/);

  const width = widthMatch ? Number.parseFloat(widthMatch[1]) : Number.NaN;
  const height = heightMatch ? Number.parseFloat(heightMatch[1]) : Number.NaN;

  if (Number.isFinite(width) && Number.isFinite(height)) {
    return { width, height };
  }

  if (viewBoxMatch) {
    const [, rawViewBox] = viewBoxMatch;
    const parts = rawViewBox
      .trim()
      .split(/\s+/)
      .map((value) => Number.parseFloat(value));
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3])) {
      return { width: parts[2], height: parts[3] };
    }
  }

  return { width: 24, height: 24 };
}

function normalizeSvgFrame(
  svg: string,
  slot: CursorSlot,
): {
  svg: string;
  scaleX: number;
  scaleY: number;
} {
  const source = parseSvgFrame(svg);
  const box = CURSOR_BOX[slot];
  const scale = Math.min(box.width / source.width, box.height / source.height);
  const targetWidth = Math.max(1, Math.round(source.width * scale * 1000) / 1000);
  const targetHeight = Math.max(1, Math.round(source.height * scale * 1000) / 1000);

  const normalized = svg
    .replace(/\swidth="[^"]+"/, ` width="${targetWidth}"`)
    .replace(/\sheight="[^"]+"/, ` height="${targetHeight}"`);

  return {
    svg: normalized,
    scaleX: targetWidth / source.width,
    scaleY: targetHeight / source.height,
  };
}

function scaleHotspot(
  hotspot: ThemeCursorItem['hotspot'],
  scaleX: number,
  scaleY: number,
): ThemeCursorItem['hotspot'] {
  if (!hotspot || hotspot === 'center' || hotspot === 'top-left') {
    return hotspot;
  }

  return {
    x: Math.round(hotspot.x * scaleX * 1000) / 1000,
    y: Math.round(hotspot.y * scaleY * 1000) / 1000,
  };
}

function sanitizeSvgIds(svg: string, prefix: string): string {
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  let output = svg;

  for (const id of ids) {
    const nextId = `${prefix}-${id}`;
    output = output.replaceAll(`id="${id}"`, `id="${nextId}"`);
    output = output.replaceAll(`url(#${id})`, `url(#${nextId})`);
    output = output.replaceAll(`href="#${id}"`, `href="#${nextId}"`);
    output = output.replaceAll(`xlink:href="#${id}"`, `xlink:href="#${nextId}"`);
  }

  return output;
}

function tokenizeSvg(svg: string, colors: Record<string, string>): string {
  return svg
    .replaceAll(
      'fill="black"',
      `fill="var(--cursor-primary, ${colors.primary ?? DEFAULT_PRIMARY})"`,
    )
    .replaceAll(
      'stroke="black"',
      `stroke="var(--cursor-primary, ${colors.primary ?? DEFAULT_PRIMARY})"`,
    )
    .replaceAll(
      'fill="white"',
      `fill="var(--cursor-secondary, ${colors.secondary ?? DEFAULT_SECONDARY})"`,
    )
    .replaceAll(
      'stroke="white"',
      `stroke="var(--cursor-secondary, ${colors.secondary ?? DEFAULT_SECONDARY})"`,
    );
}

function createCursorFactory(entry: CursorManifestEntry): CursorFactory {
  const defaultColors = entry.defaultColors ?? {
    primary: DEFAULT_PRIMARY,
    secondary: DEFAULT_SECONDARY,
  };
  const presets = entry.presets ?? [];
  const isConfigurable = presets.length > 0;
  let renderCount = 0;

  const factory = ((options: CursorFactoryOptions = {}) => {
    const colors = { ...defaultColors, ...(options.colors ?? {}) };
    renderCount += 1;
    const normalizedFrame = normalizeSvgFrame(entry.svg, entry.slot);
    const html = tokenizeSvg(
      sanitizeSvgIds(normalizedFrame.svg, `${entry.exportName}-${renderCount}`),
      colors,
    );

    const themeItem: ThemeCursorItem = {
      html,
      hotspot: scaleHotspot(entry.hotspot, normalizedFrame.scaleX, normalizedFrame.scaleY),
      onStateChange: (wrapperEl: HTMLElement) => {
        wrapperEl.style.setProperty('--cursor-primary', colors.primary ?? defaultColors.primary);
        wrapperEl.style.setProperty(
          '--cursor-secondary',
          colors.secondary ?? defaultColors.secondary,
        );
      },
    };

    return themeItem;
  }) as CursorFactory;

  factory.exportName = entry.exportName;
  factory.label = entry.label;
  factory.slot = entry.slot;
  factory.presets = presets;
  factory.isConfigurable = isConfigurable;
  factory.defaultColors = defaultColors;
  factory.hotspot = scaleHotspot(entry.hotspot, 1, 1);

  return factory;
}

const manifest: CursorManifestEntry[] = [
  {
    exportName: 'bibataDark',
    label: 'Bibata Dark',
    slot: 'default',
    svg: bibataDarkSvg,
    hotspot: { x: 5, y: 4 },
    presets: presets(
      ['default', 'Classic', '#000000', '#ffffff'],
      ['carbon', 'Carbon', '#101418', '#e5edf5'],
      ['mint', 'Mint', '#0d9488', '#ecfeff'],
      ['ember', 'Ember', '#b91c1c', '#fff1f2'],
    ),
  },
  {
    exportName: 'bibataDik',
    label: 'Bibata Dik',
    slot: 'default',
    svg: bibataDikSvg,
    hotspot: { x: 98, y: 8 },
    presets: presets(
      ['default', 'Mono', '#111111', '#f8fafc'],
      ['leaf', 'Leaf', '#15803d', '#ecfccb'],
      ['sunset', 'Sunset', '#ea580c', '#fff7ed'],
      ['violet', 'Violet', '#6d28d9', '#f5f3ff'],
    ),
  },
  {
    exportName: 'bibataSmooth',
    label: 'Bibata Smooth',
    slot: 'default',
    svg: bibataSmoothSvg,
    hotspot: { x: 21, y: 2 },
    presets: presets(
      ['default', 'Graphite', '#0f172a', '#f8fafc'],
      ['ocean', 'Ocean', '#0369a1', '#e0f2fe'],
      ['berry', 'Berry', '#be185d', '#fdf2f8'],
      ['forest', 'Forest', '#166534', '#ecfdf5'],
    ),
  },
  {
    exportName: 'figmaCursor',
    label: 'Figma',
    slot: 'default',
    svg: figmaDefaultSvg,
    hotspot: { x: 3, y: 2 },
    presets: presets(
      ['default', 'Ink', '#111827', '#f9fafb'],
      ['signal', 'Signal', '#dc2626', '#fff7ed'],
      ['pool', 'Pool', '#0284c7', '#ecfeff'],
      ['orchid', 'Orchid', '#9333ea', '#faf5ff'],
    ),
  },
  {
    exportName: 'figmaRijit',
    label: 'Figma Rijit',
    slot: 'default',
    svg: figmaRijitSvg,
    hotspot: { x: 2, y: 1 },
    presets: presets(
      ['default', 'Neutral', '#111827', '#ffffff'],
      ['copper', 'Copper', '#b45309', '#fff7ed'],
      ['teal', 'Teal', '#0f766e', '#f0fdfa'],
      ['plum', 'Plum', '#7e22ce', '#faf5ff'],
    ),
  },
  {
    exportName: 'figmaRijitShadow',
    label: 'Figma Rijit Shadow',
    slot: 'default',
    svg: figmaRijitShadowSvg,
    hotspot: { x: 4, y: 3 },
    presets: presets(
      ['default', 'Shadow', '#111827', '#ffffff'],
      ['ruby', 'Ruby', '#991b1b', '#fef2f2'],
      ['azure', 'Azure', '#1d4ed8', '#eff6ff'],
      ['olive', 'Olive', '#4d7c0f', '#f7fee7'],
    ),
  },
  {
    exportName: 'figmaSmooth',
    label: 'Figma Smooth',
    slot: 'default',
    svg: figmaSmoothSvg,
    hotspot: { x: 3, y: 2 },
    presets: presets(
      ['default', 'Smooth', '#0f172a', '#ffffff'],
      ['peach', 'Peach', '#ea580c', '#fff7ed'],
      ['lagoon', 'Lagoon', '#0f766e', '#ecfeff'],
      ['iris', 'Iris', '#7c3aed', '#f5f3ff'],
    ),
  },
  {
    exportName: 'macosCursor',
    label: 'macOS',
    slot: 'default',
    svg: macosDefaultSvg,
    hotspot: { x: 3, y: 2 },
    presets: presets(
      ['default', 'System', '#000000', '#ffffff'],
      ['skyline', 'Skyline', '#0284c7', '#f8fafc'],
      ['coral', 'Coral', '#f97316', '#fff7ed'],
      ['sage', 'Sage', '#3f6212', '#f7fee7'],
    ),
  },
  {
    exportName: 'macosDark',
    label: 'macOS Dark',
    slot: 'default',
    svg: macosDarkSvg,
    hotspot: { x: 2, y: 2 },
    presets: presets(
      ['default', 'Night', '#111827', '#f8fafc'],
      ['aurora', 'Aurora', '#0f766e', '#ecfeff'],
      ['flame', 'Flame', '#c2410c', '#fff7ed'],
      ['ultra', 'Ultra', '#4338ca', '#eef2ff'],
    ),
  },
  {
    exportName: 'pcCursor',
    label: 'PC',
    slot: 'default',
    svg: pcDefaultSvg,
    hotspot: { x: 4, y: 3 },
    presets: presets(
      ['default', 'PC', '#000000', '#ffffff'],
      ['matrix', 'Matrix', '#166534', '#dcfce7'],
      ['alert', 'Alert', '#b91c1c', '#fee2e2'],
      ['frost', 'Frost', '#2563eb', '#eff6ff'],
    ),
  },
  {
    exportName: 'pcRijit',
    label: 'PC Rijit',
    slot: 'default',
    svg: pcRijitSvg,
    hotspot: { x: 4, y: 3 },
    presets: presets(
      ['default', 'Rigid', '#111827', '#ffffff'],
      ['sand', 'Sand', '#92400e', '#fffbeb'],
      ['mint', 'Mint', '#047857', '#ecfdf5'],
      ['iris', 'Iris', '#6d28d9', '#faf5ff'],
    ),
  },
  {
    exportName: 'pcRijitDark',
    label: 'PC Rijit Dark',
    slot: 'default',
    svg: pcRijitDarkSvg,
    hotspot: { x: 3, y: 2 },
    presets: presets(
      ['default', 'Dark', '#020617', '#f8fafc'],
      ['ruby', 'Ruby', '#9f1239', '#fff1f2'],
      ['cyan', 'Cyan', '#0891b2', '#ecfeff'],
      ['lime', 'Lime', '#65a30d', '#f7fee7'],
    ),
  },
  {
    exportName: 'windows11Cursor',
    label: 'Windows 11',
    slot: 'default',
    svg: windows11DefaultSvg,
    hotspot: 'top-left',
    presets: presets(
      ['default', 'Windows', '#000000', '#ffffff'],
      ['blue', 'Blue', '#1d4ed8', '#dbeafe'],
      ['violet', 'Violet', '#6d28d9', '#ede9fe'],
      ['orange', 'Orange', '#ea580c', '#ffedd5'],
    ),
  },
  {
    exportName: 'bibataPointer',
    label: 'Bibata Pointer',
    slot: 'pointer',
    svg: bibataPointerSvg,
    hotspot: { x: 113, y: 21 },
    presets: presets(
      ['default', 'Pointer', '#000000', '#ffffff'],
      ['leaf', 'Leaf', '#15803d', '#dcfce7'],
      ['berry', 'Berry', '#be185d', '#fdf2f8'],
      ['aqua', 'Aqua', '#0891b2', '#ecfeff'],
    ),
  },
  {
    exportName: 'figmaPointer',
    label: 'Figma Pointer',
    slot: 'pointer',
    svg: figmaPointerSvg,
    hotspot: { x: 8, y: 0 },
    presets: presets(
      ['default', 'Tap', '#111827', '#ffffff'],
      ['gold', 'Gold', '#ca8a04', '#fefce8'],
      ['reef', 'Reef', '#0f766e', '#ecfeff'],
      ['plum', 'Plum', '#7e22ce', '#faf5ff'],
    ),
  },
  {
    exportName: 'macosPointer',
    label: 'macOS Pointer',
    slot: 'pointer',
    svg: macosPointerSvg,
    hotspot: { x: 6, y: 2 },
    presets: presets(
      ['default', 'Click', '#111827', '#ffffff'],
      ['lava', 'Lava', '#c2410c', '#fff7ed'],
      ['mint', 'Mint', '#047857', '#ecfdf5'],
      ['indigo', 'Indigo', '#4338ca', '#eef2ff'],
    ),
  },
  {
    exportName: 'windows11Pointer',
    label: 'Windows 11 Pointer',
    slot: 'pointer',
    svg: windows11PointerSvg,
    hotspot: { x: 7, y: 0 },
    presets: presets(
      ['default', 'Touch', '#1570ef', '#ffffff'],
      ['rose', 'Rose', '#e11d48', '#fff1f2'],
      ['teal', 'Teal', '#0f766e', '#f0fdfa'],
      ['amber', 'Amber', '#d97706', '#fffbeb'],
    ),
  },
  {
    exportName: 'beamText',
    label: 'Beam Text',
    slot: 'text',
    svg: beamTextSvg,
    hotspot: { x: 4, y: 9 },
    presets: presets(
      ['default', 'Beam', '#111827', '#f8fafc'],
      ['terminal', 'Terminal', '#22c55e', '#052e16'],
      ['editor', 'Editor', '#2563eb', '#eff6ff'],
      ['focus', 'Focus', '#7c3aed', '#f5f3ff'],
    ),
  },
  {
    exportName: 'bibataText',
    label: 'Bibata Text',
    slot: 'text',
    svg: bibataTextSvg,
    hotspot: 'center',
    presets: presets(
      ['default', 'I-Beam', '#111827', '#ffffff'],
      ['ocean', 'Ocean', '#0f766e', '#ecfeff'],
      ['rose', 'Rose', '#be185d', '#fdf2f8'],
      ['amber', 'Amber', '#b45309', '#fffbeb'],
    ),
  },
  {
    exportName: 'macosText',
    label: 'macOS Text',
    slot: 'text',
    svg: macosTextSvg,
    hotspot: { x: 4, y: 9 },
    presets: presets(
      ['default', 'Text', '#363b3e', '#ffffff'],
      ['ice', 'Ice', '#0369a1', '#f0f9ff'],
      ['grape', 'Grape', '#6d28d9', '#faf5ff'],
      ['ember', 'Ember', '#c2410c', '#fff7ed'],
    ),
  },
  {
    exportName: 'pcText',
    label: 'PC Text',
    slot: 'text',
    svg: pcTextSvg,
    hotspot: { x: 8, y: 11 },
    presets: presets(
      ['default', 'Caret', '#000001', '#fffffe'],
      ['neon', 'Neon', '#16a34a', '#f0fdf4'],
      ['ruby', 'Ruby', '#b91c1c', '#fef2f2'],
      ['ink', 'Ink', '#1d4ed8', '#eff6ff'],
    ),
  },
  {
    exportName: 'windows11Text',
    label: 'Windows 11 Text',
    slot: 'text',
    svg: windows11TextSvg,
    hotspot: { x: 5, y: 9 },
    presets: presets(
      ['default', 'Windows', '#1570ef', '#ffffff'],
      ['mint', 'Mint', '#059669', '#ecfdf5'],
      ['sunset', 'Sunset', '#ea580c', '#fff7ed'],
      ['violet', 'Violet', '#7c3aed', '#f5f3ff'],
    ),
  },
];

const factories = Object.fromEntries(
  manifest.map((entry) => [entry.exportName, createCursorFactory(entry)]),
) as Record<string, CursorFactory>;

function entryFor(factory: CursorFactory): ProCursorCatalogEntry {
  return {
    exportName: factory.exportName,
    label: factory.label,
    slot: factory.slot,
    presets: factory.presets,
    isConfigurable: factory.isConfigurable,
    defaultColors: factory.defaultColors,
    hotspot: factory.hotspot,
    factory,
    previewHtml: factory().html,
  };
}

export const bibataDark = factories.bibataDark;
export const bibataDik = factories.bibataDik;
export const bibataSmooth = factories.bibataSmooth;
export const figmaCursor = factories.figmaCursor;
export const figmaRijit = factories.figmaRijit;
export const figmaRijitShadow = factories.figmaRijitShadow;
export const figmaSmooth = factories.figmaSmooth;
export const macosCursor = factories.macosCursor;
export const macosDark = factories.macosDark;
export const pcCursor = factories.pcCursor;
export const pcRijit = factories.pcRijit;
export const pcRijitDark = factories.pcRijitDark;
export const windows11Cursor = factories.windows11Cursor;

export const bibataPointer = factories.bibataPointer;
export const figmaPointer = factories.figmaPointer;
export const macosPointer = factories.macosPointer;
export const windows11Pointer = factories.windows11Pointer;

export const beamText = factories.beamText;
export const bibataText = factories.bibataText;
export const macosText = factories.macosText;
export const pcText = factories.pcText;
export const windows11Text = factories.windows11Text;

export const proCursorCatalog: ProCursorCatalog = {
  default: [
    entryFor(bibataDark),
    entryFor(bibataDik),
    entryFor(bibataSmooth),
    entryFor(figmaCursor),
    entryFor(figmaRijit),
    entryFor(figmaRijitShadow),
    entryFor(figmaSmooth),
    entryFor(macosCursor),
    entryFor(macosDark),
    entryFor(pcCursor),
    entryFor(pcRijit),
    entryFor(pcRijitDark),
    entryFor(windows11Cursor),
  ],
  pointer: [
    entryFor(bibataPointer),
    entryFor(figmaPointer),
    entryFor(macosPointer),
    entryFor(windows11Pointer),
  ],
  text: [
    entryFor(beamText),
    entryFor(bibataText),
    entryFor(macosText),
    entryFor(pcText),
    entryFor(windows11Text),
  ],
};

export const FOO = 'bar';
