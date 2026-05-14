import { describe, expect, it } from 'vitest';

import { bibataDark, bibataPointer, bibataText, proCursorCatalog } from './cursors';

describe('pro cursors', () => {
  it('creates valid theme cursor items', () => {
    const cursor = bibataDark();

    expect(cursor.html).toContain('<svg');
    expect(cursor.html).toContain('width="21.61"');
    expect(cursor.html).toContain('height="28"');
    expect(cursor.hotspot).toEqual({ x: 0.581, y: 0.465 });
    expect(typeof cursor.onStateChange).toBe('function');
  });

  it('scales hotspot metadata with normalized cursor bounds', () => {
    expect(bibataPointer().hotspot).toEqual({ x: 13.242, y: 2.461 });
    expect(bibataText().hotspot).toBe('center');
  });

  it('keeps default token colors when no overrides are provided', () => {
    const cursor = bibataDark();

    expect(cursor.html).toContain('var(--cursor-primary, #000000)');
    expect(cursor.html).toContain('var(--cursor-secondary, #ffffff)');
  });

  it('applies token overrides through css variables', () => {
    const wrapper = document.createElement('div');
    const cursor = bibataDark({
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
    expect(proCursorCatalog.default.length).toBeGreaterThan(0);
    expect(proCursorCatalog.pointer.length).toBeGreaterThan(0);
    expect(proCursorCatalog.text.length).toBeGreaterThan(0);
    expect(proCursorCatalog.default[0]?.factory.exportName).toBeTruthy();
  });
});
