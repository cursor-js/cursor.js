import { describe, expect, it } from 'vitest';

import * as cursors from './cursors.js';
import { cursorCatalog, figmaPointer, macosCursor, windows11Cursor } from './cursors.js';

describe('cursor themes', () => {
  it('creates valid theme cursor items', () => {
    const cursor = macosCursor();

    expect(cursor.html).toContain('<svg');
    expect(cursor.html).toContain('width="19.478"');
    expect(cursor.html).toContain('height="28"');
    expect(cursor.hotspot).toEqual({ x: 3.652, y: 2.435 });
    expect(typeof cursor.onStateChange).toBe('function');
  });

  it('scales hotspot metadata with normalized cursor bounds', () => {
    expect(figmaPointer().hotspot).toEqual({ x: 11.428, y: 0 });
    expect(windows11Cursor().hotspot).toBe('top-left');
  });

  it('keeps default token colors when no overrides are provided', () => {
    const cursor = macosCursor();

    expect(cursor.html).toContain('var(--cursor-primary, #000000)');
    expect(cursor.html).toContain('var(--cursor-secondary, #ffffff)');
  });

  it('applies token overrides through css variables', () => {
    const wrapper = document.createElement('div');
    const cursor = macosCursor({
      colors: {
        primary: '#ff0000',
        secondary: '#00ff00',
      },
    });

    cursor.onStateChange?.(wrapper, {});

    expect(wrapper.style.getPropertyValue('--cursor-primary')).toBe('#ff0000');
    expect(wrapper.style.getPropertyValue('--cursor-secondary')).toBe('#00ff00');
    expect(cursor.html).toContain('var(--cursor-primary, #ff0000)');
    expect(cursor.html).toContain('var(--cursor-secondary, #00ff00)');
  });

  it('exposes grouped catalog metadata', () => {
    expect(cursorCatalog.default.length).toBeGreaterThan(0);
    expect(cursorCatalog.pointer.length).toBeGreaterThan(0);
    expect(cursorCatalog.text.length).toBeGreaterThan(0);
    expect(cursorCatalog.default[0]?.factory.exportName).toBeTruthy();
  });

  it('does not ship the GPL-licensed Bibata cursors', () => {
    const catalogNames = [
      ...cursorCatalog.default,
      ...cursorCatalog.pointer,
      ...cursorCatalog.text,
    ].map((entry) => `${entry.exportName} ${entry.label}`);

    expect(Object.keys(cursors).filter((name) => /bibata/i.test(name))).toEqual([]);
    expect(catalogNames.filter((name) => /bibata/i.test(name))).toEqual([]);
  });
});
