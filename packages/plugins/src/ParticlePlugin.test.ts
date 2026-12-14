import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ParticlePlugin } from './ParticlePlugin.js';
import { Cursor } from '@cursor.js/core';

describe('ParticlePlugin', () => {
  let cursor: Cursor;
  let plugins: ParticlePlugin[] = [];

  beforeEach(() => {
    // Setup minimal DOM for testing
    document.body.innerHTML = '';
    Element.prototype.animate = vi.fn().mockReturnValue({ finished: Promise.resolve() });

    cursor = new Cursor({ startPoint: { x: 100, y: 100 } });
    plugins = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    plugins.forEach((p) => {
      if (p.onDestroy) p.onDestroy();
    });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should initialize with default options', () => {
    const plugin = new ParticlePlugin();
    plugins.push(plugin);
    expect(plugin.name).toBe('particle');
  });

  it('should create particles on virtual cursor click', () => {
    const plugin = new ParticlePlugin({ particleCount: 5 });
    plugins.push(plugin);
    plugin.install(cursor);

    // Trigger virtual cursor click
    plugin.onClickStart!(document.body);

    // Check if particles container was appended to body
    // since particles are absolute and usually container/div or svg
    const particles = document.querySelectorAll('.cursor-js-particle');
    expect(particles.length).toBe(5);
  });

  it('stays with a cursor that is fixed to the screen', () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1000);
    const plugin = new ParticlePlugin({ particleCount: 1 });
    plugins.push(plugin);
    plugin.install(new Cursor({ position: 'fixed', startPoint: { x: 100, y: 1100 } }));

    plugin.onClickStart!(document.body);

    const particle = document.querySelector<HTMLElement>('.cursor-js-particle')!;
    expect(particle.style).toMatchObject({ position: 'fixed', left: '100px', top: '100px' });
  });

  it('should remove particles after duration', () => {
    const plugin = new ParticlePlugin({ particleCount: 1, duration: 500 });
    plugins.push(plugin);
    plugin.install(cursor);

    // Trigger virtual cursor click
    plugin.onClickStart!(document.body);

    expect(document.querySelectorAll('.cursor-js-particle').length).toBe(1);

    vi.advanceTimersByTime(600);

    // The single particle should have been removed
    expect(document.querySelectorAll('.cursor-js-particle').length).toBe(0);
  });
});
