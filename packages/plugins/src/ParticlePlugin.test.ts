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

    cursor = {
      cursor: { x: 100, y: 100 },
    } as unknown as Cursor;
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
