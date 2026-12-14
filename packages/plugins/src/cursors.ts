import type { ThemeCursorItem } from '@cursor.js/core';

import beamTextSvg from './assets/text-cursors/beam.svg?raw';
import macosTextSvg from './assets/text-cursors/macos.svg?raw';
import pcTextSvg from './assets/text-cursors/pc.svg?raw';
import windows11TextSvg from './assets/text-cursors/windows11.svg?raw';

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

export interface CursorCatalogEntry extends CursorFactoryMetadata {
  factory: CursorFactory;
  previewHtml: string;
}

export type CursorCatalog = Record<CursorSlot, CursorCatalogEntry[]>;

type CursorManifestEntry = {
  exportName: string;
  label: string;
  slot: CursorSlot;
  svg: string;
  hotspot: ThemeCursorItem['hotspot'];
  defaultColors?: Record<string, string>;
  presets?: PresetTuple[];
};

type PresetTuple = [id: string, label: string, primary: string, secondary: string];

const DEFAULT_PRIMARY = '#000000';
const DEFAULT_SECONDARY = '#ffffff';

const CURSOR_BOX: Record<CursorSlot, { width: number; height: number }> = {
  default: { width: 28, height: 28 },
  pointer: { width: 30, height: 30 },
  text: { width: 18, height: 28 },
};

function toPresets(items: PresetTuple[]): CursorColorPreset[] {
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
  const presets = toPresets(entry.presets ?? []);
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

function entryFor(factory: CursorFactory): CursorCatalogEntry {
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

function createCatalog(factories: CursorFactory[]): CursorCatalog {
  const bySlot = (slot: CursorSlot) =>
    factories.filter((factory) => factory.slot === slot).map(entryFor);
  return { default: bySlot('default'), pointer: bySlot('pointer'), text: bySlot('text') };
}

// Each cursor stands on its own and is marked as pure, so that bundlers keep only the ones in use.

export const figmaCursor = /* #__PURE__ */ createCursorFactory({
  exportName: 'figmaCursor',
  label: 'Figma',
  slot: 'default',
  svg: figmaDefaultSvg,
  hotspot: { x: 3, y: 2 },
  presets: [
    ['default', 'Ink', '#111827', '#f9fafb'],
    ['signal', 'Signal', '#dc2626', '#fff7ed'],
    ['pool', 'Pool', '#0284c7', '#ecfeff'],
    ['orchid', 'Orchid', '#9333ea', '#faf5ff'],
  ],
});

export const figmaRijit = /* #__PURE__ */ createCursorFactory({
  exportName: 'figmaRijit',
  label: 'Figma Rijit',
  slot: 'default',
  svg: figmaRijitSvg,
  hotspot: { x: 2, y: 1 },
  presets: [
    ['default', 'Neutral', '#111827', '#ffffff'],
    ['copper', 'Copper', '#b45309', '#fff7ed'],
    ['teal', 'Teal', '#0f766e', '#f0fdfa'],
    ['plum', 'Plum', '#7e22ce', '#faf5ff'],
  ],
});

export const figmaRijitShadow = /* #__PURE__ */ createCursorFactory({
  exportName: 'figmaRijitShadow',
  label: 'Figma Rijit Shadow',
  slot: 'default',
  svg: figmaRijitShadowSvg,
  hotspot: { x: 4, y: 3 },
  presets: [
    ['default', 'Shadow', '#111827', '#ffffff'],
    ['ruby', 'Ruby', '#991b1b', '#fef2f2'],
    ['azure', 'Azure', '#1d4ed8', '#eff6ff'],
    ['olive', 'Olive', '#4d7c0f', '#f7fee7'],
  ],
});

export const figmaSmooth = /* #__PURE__ */ createCursorFactory({
  exportName: 'figmaSmooth',
  label: 'Figma Smooth',
  slot: 'default',
  svg: figmaSmoothSvg,
  hotspot: { x: 3, y: 2 },
  presets: [
    ['default', 'Smooth', '#0f172a', '#ffffff'],
    ['peach', 'Peach', '#ea580c', '#fff7ed'],
    ['lagoon', 'Lagoon', '#0f766e', '#ecfeff'],
    ['iris', 'Iris', '#7c3aed', '#f5f3ff'],
  ],
});

export const macosCursor = /* #__PURE__ */ createCursorFactory({
  exportName: 'macosCursor',
  label: 'macOS',
  slot: 'default',
  svg: macosDefaultSvg,
  hotspot: { x: 3, y: 2 },
  presets: [
    ['default', 'System', '#000000', '#ffffff'],
    ['skyline', 'Skyline', '#0284c7', '#f8fafc'],
    ['coral', 'Coral', '#f97316', '#fff7ed'],
    ['sage', 'Sage', '#3f6212', '#f7fee7'],
  ],
});

export const macosDark = /* #__PURE__ */ createCursorFactory({
  exportName: 'macosDark',
  label: 'macOS Dark',
  slot: 'default',
  svg: macosDarkSvg,
  hotspot: { x: 2, y: 2 },
  presets: [
    ['default', 'Night', '#111827', '#f8fafc'],
    ['aurora', 'Aurora', '#0f766e', '#ecfeff'],
    ['flame', 'Flame', '#c2410c', '#fff7ed'],
    ['ultra', 'Ultra', '#4338ca', '#eef2ff'],
  ],
});

export const pcCursor = /* #__PURE__ */ createCursorFactory({
  exportName: 'pcCursor',
  label: 'PC',
  slot: 'default',
  svg: pcDefaultSvg,
  hotspot: { x: 4, y: 3 },
  presets: [
    ['default', 'PC', '#000000', '#ffffff'],
    ['matrix', 'Matrix', '#166534', '#dcfce7'],
    ['alert', 'Alert', '#b91c1c', '#fee2e2'],
    ['frost', 'Frost', '#2563eb', '#eff6ff'],
  ],
});

export const pcRijit = /* #__PURE__ */ createCursorFactory({
  exportName: 'pcRijit',
  label: 'PC Rijit',
  slot: 'default',
  svg: pcRijitSvg,
  hotspot: { x: 4, y: 3 },
  presets: [
    ['default', 'Rigid', '#111827', '#ffffff'],
    ['sand', 'Sand', '#92400e', '#fffbeb'],
    ['mint', 'Mint', '#047857', '#ecfdf5'],
    ['iris', 'Iris', '#6d28d9', '#faf5ff'],
  ],
});

export const pcRijitDark = /* #__PURE__ */ createCursorFactory({
  exportName: 'pcRijitDark',
  label: 'PC Rijit Dark',
  slot: 'default',
  svg: pcRijitDarkSvg,
  hotspot: { x: 3, y: 2 },
  presets: [
    ['default', 'Dark', '#020617', '#f8fafc'],
    ['ruby', 'Ruby', '#9f1239', '#fff1f2'],
    ['cyan', 'Cyan', '#0891b2', '#ecfeff'],
    ['lime', 'Lime', '#65a30d', '#f7fee7'],
  ],
});

export const windows11Cursor = /* #__PURE__ */ createCursorFactory({
  exportName: 'windows11Cursor',
  label: 'Windows 11',
  slot: 'default',
  svg: windows11DefaultSvg,
  hotspot: 'top-left',
  presets: [
    ['default', 'Windows', '#000000', '#ffffff'],
    ['blue', 'Blue', '#1d4ed8', '#dbeafe'],
    ['violet', 'Violet', '#6d28d9', '#ede9fe'],
    ['orange', 'Orange', '#ea580c', '#ffedd5'],
  ],
});

export const figmaPointer = /* #__PURE__ */ createCursorFactory({
  exportName: 'figmaPointer',
  label: 'Figma Pointer',
  slot: 'pointer',
  svg: figmaPointerSvg,
  hotspot: { x: 8, y: 0 },
  presets: [
    ['default', 'Tap', '#111827', '#ffffff'],
    ['gold', 'Gold', '#ca8a04', '#fefce8'],
    ['reef', 'Reef', '#0f766e', '#ecfeff'],
    ['plum', 'Plum', '#7e22ce', '#faf5ff'],
  ],
});

export const macosPointer = /* #__PURE__ */ createCursorFactory({
  exportName: 'macosPointer',
  label: 'macOS Pointer',
  slot: 'pointer',
  svg: macosPointerSvg,
  hotspot: { x: 6, y: 2 },
  presets: [
    ['default', 'Click', '#111827', '#ffffff'],
    ['lava', 'Lava', '#c2410c', '#fff7ed'],
    ['mint', 'Mint', '#047857', '#ecfdf5'],
    ['indigo', 'Indigo', '#4338ca', '#eef2ff'],
  ],
});

export const windows11Pointer = /* #__PURE__ */ createCursorFactory({
  exportName: 'windows11Pointer',
  label: 'Windows 11 Pointer',
  slot: 'pointer',
  svg: windows11PointerSvg,
  hotspot: { x: 7, y: 0 },
  presets: [
    ['default', 'Touch', '#1570ef', '#ffffff'],
    ['rose', 'Rose', '#e11d48', '#fff1f2'],
    ['teal', 'Teal', '#0f766e', '#f0fdfa'],
    ['amber', 'Amber', '#d97706', '#fffbeb'],
  ],
});

export const beamText = /* #__PURE__ */ createCursorFactory({
  exportName: 'beamText',
  label: 'Beam Text',
  slot: 'text',
  svg: beamTextSvg,
  hotspot: { x: 4, y: 9 },
  presets: [
    ['default', 'Beam', '#111827', '#f8fafc'],
    ['terminal', 'Terminal', '#22c55e', '#052e16'],
    ['editor', 'Editor', '#2563eb', '#eff6ff'],
    ['focus', 'Focus', '#7c3aed', '#f5f3ff'],
  ],
});

export const macosText = /* #__PURE__ */ createCursorFactory({
  exportName: 'macosText',
  label: 'macOS Text',
  slot: 'text',
  svg: macosTextSvg,
  hotspot: { x: 4, y: 9 },
  presets: [
    ['default', 'Text', '#363b3e', '#ffffff'],
    ['ice', 'Ice', '#0369a1', '#f0f9ff'],
    ['grape', 'Grape', '#6d28d9', '#faf5ff'],
    ['ember', 'Ember', '#c2410c', '#fff7ed'],
  ],
});

export const pcText = /* #__PURE__ */ createCursorFactory({
  exportName: 'pcText',
  label: 'PC Text',
  slot: 'text',
  svg: pcTextSvg,
  hotspot: { x: 8, y: 11 },
  presets: [
    ['default', 'Caret', '#000001', '#fffffe'],
    ['neon', 'Neon', '#16a34a', '#f0fdf4'],
    ['ruby', 'Ruby', '#b91c1c', '#fef2f2'],
    ['ink', 'Ink', '#1d4ed8', '#eff6ff'],
  ],
});

export const windows11Text = /* #__PURE__ */ createCursorFactory({
  exportName: 'windows11Text',
  label: 'Windows 11 Text',
  slot: 'text',
  svg: windows11TextSvg,
  hotspot: { x: 5, y: 9 },
  presets: [
    ['default', 'Windows', '#1570ef', '#ffffff'],
    ['mint', 'Mint', '#059669', '#ecfdf5'],
    ['sunset', 'Sunset', '#ea580c', '#fff7ed'],
    ['violet', 'Violet', '#7c3aed', '#f5f3ff'],
  ],
});

export const cursorCatalog: CursorCatalog = /* #__PURE__ */ createCatalog([
  figmaCursor,
  figmaRijit,
  figmaRijitShadow,
  figmaSmooth,
  macosCursor,
  macosDark,
  pcCursor,
  pcRijit,
  pcRijitDark,
  windows11Cursor,
  figmaPointer,
  macosPointer,
  windows11Pointer,
  beamText,
  macosText,
  pcText,
  windows11Text,
]);
