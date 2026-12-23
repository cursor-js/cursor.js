import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '../core/Cursor.js';
import { ThemePlugin, cursorTypeFor } from './ThemePlugin.js';

describe('ThemePlugin', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="container">
        <button id="test-btn">Click me</button>
        <input id="test-input" type="text" />
      </div>
    `;

    // Mock document.elementFromPoint
    document.elementFromPoint = vi.fn((x, y) => {
      // Mock simple bounds just for cursor detection
      if (x > 10 && x < 50 && y > 10 && y < 50) return document.getElementById('test-input');
      if (x > 60 && x < 100 && y > 10 && y < 50) return document.getElementById('test-btn');
      return document.getElementById('container');
    });

    // JS dom might not have matchMedia or such? Let's just mock what's needed.
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('can be initialized with a theme pack', () => {
    const themePlugin = new ThemePlugin({
      default: { html: '<svg id="default-svg"></svg>' },
    });
    expect(themePlugin.name).toBe('ThemePlugin');
  });

  it('appends wrapper and default cursor svg when installed', () => {
    const themePlugin = new ThemePlugin({
      default: { html: '<svg id="default-svg"></svg>' },
    });
    const c = new Cursor();
    c.use(themePlugin);

    // GhostCursor should have our wrapper now
    const wrapper = c.cursor.el.querySelector('.cursor-theme-wrapper');
    expect(wrapper).not.toBeNull();
    expect(wrapper!.innerHTML).toContain('default-svg');

    c.destroy();
  });

  it('changes state/theme cursor when requested via setState', async () => {
    const themePlugin = new ThemePlugin({
      default: { html: '<svg id="default-svg"></svg>' },
      text: { html: '<svg id="text-svg"></svg>', hotspot: 'center' },
    });
    const c = new Cursor();
    c.use(themePlugin);

    await c.setState({ theme: { cursor: 'text' } }).finished;

    const wrapper = c.cursor.el.querySelector('.cursor-theme-wrapper') as HTMLElement;
    expect(wrapper.innerHTML).toContain('text-svg');
    expect(wrapper.style.transform).toBe('translate(-50%, -50%)');

    c.destroy();
  });

  it('falls back to default theme slots when only some cursors are overridden', async () => {
    const themePlugin = new ThemePlugin({
      default: { html: '<svg id="default-svg"></svg>' },
    });
    const c = new Cursor();
    c.use(themePlugin);

    await c.setState({ theme: { cursor: 'pointer' } }).finished;

    const wrapper = c.cursor.el.querySelector('.cursor-theme-wrapper') as HTMLElement;
    expect(wrapper.innerHTML).toContain('--cursor-primary');

    c.destroy();
  });

  it('auto detects text inputs via elementFromPoint on move', async () => {
    const themePlugin = new ThemePlugin(
      {
        default: { html: '<svg id="default-svg"></svg>' },
        text: { html: '<svg id="text-svg"></svg>' },
      },
      { auto: true },
    );

    const c = new Cursor();
    c.use(themePlugin);

    // move over input
    c.cursor.moveTo(30, 30);
    // Theme plugin hooks into onMove maybe, we can simulate move directly
    themePlugin.onMove?.(30, 30);

    // await cursor queue
    await c.finished;

    const wrapper = c.cursor.el.querySelector('.cursor-theme-wrapper') as HTMLElement;
    expect(wrapper.innerHTML).toContain('text-svg');

    c.destroy();
  });

  it('exposes configurable built-in cursor factories', () => {
    const defaultCursor = ThemePlugin.cursors.default({
      colors: { primary: '#ff0000', outline: '#0000ff' },
    });
    const wrapper = document.createElement('div');

    expect(defaultCursor.html).toContain('--cursor-primary');
    expect(defaultCursor.html).toContain('--cursor-outline');

    defaultCursor.onStateChange?.(wrapper, {});

    expect(wrapper.style.getPropertyValue('--cursor-primary')).toBe('#ff0000');
    expect(wrapper.style.getPropertyValue('--cursor-outline')).toBe('#0000ff');
  });

  it('is dark with a light outline by default, and takes CSS variables as colors', () => {
    const cursor = new Cursor().use(new ThemePlugin());
    const wrapper = cursor.cursor.el.querySelector<HTMLElement>('.cursor-theme-wrapper')!;
    expect(wrapper.style.getPropertyValue('--cursor-primary')).toBe('#111111');
    expect(wrapper.style.getPropertyValue('--cursor-outline')).toBe('#ffffff');

    const colors = { primary: 'var(--foreground)', outline: 'var(--background)' };
    const themed = new Cursor().use(
      new ThemePlugin({ default: ThemePlugin.cursors.default({ colors }) }),
    );
    const themedWrapper = themed.cursor.el.querySelector<HTMLElement>('.cursor-theme-wrapper')!;
    expect(themedWrapper.style.getPropertyValue('--cursor-primary')).toBe('var(--foreground)');
  });

  it('uses the built-in pointer hotspot offset', async () => {
    const themePlugin = new ThemePlugin();
    const c = new Cursor();
    c.use(themePlugin);

    await c.setState({ theme: { cursor: 'pointer' } }).finished;

    const wrapper = c.cursor.el.querySelector('.cursor-theme-wrapper') as HTMLElement;
    expect(wrapper.style.transform).toBe('translate(-8px, -0px)');

    c.destroy();
  });
});

describe('cursorTypeFor', () => {
  const typeOf = (html: string) => {
    document.body.innerHTML = html;
    return cursorTypeFor(document.body.firstElementChild!);
  };

  it.each([
    ['<button>Save</button>', 'pointer'],
    ['<a href="/">Home</a>', 'pointer'],
    ['<div style="cursor: pointer"></div>', 'pointer'],
    ['<input type="checkbox">', 'pointer'],
    ['<input type="email">', 'text'],
    ['<textarea></textarea>', 'text'],
    ['<div style="cursor: text"></div>', 'text'],
    ['<p>Text</p>', 'default'],
  ])('picks the cursor for %s', (html, type) => {
    expect(typeOf(html)).toBe(type);
  });
});
