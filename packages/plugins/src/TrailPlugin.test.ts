import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { TrailPlugin } from './TrailPlugin.js';

describe('TrailPlugin', () => {
  let cursor: Cursor;
  let plugin: TrailPlugin;

  beforeEach(() => {
    document.body.innerHTML = '';
    vi.useFakeTimers();
  });

  afterEach(() => {
    cursor?.destroy();
    vi.useRealTimers();
  });

  it('should initialize successfully', () => {
    plugin = new TrailPlugin();
    cursor = new Cursor();
    cursor.use(plugin);
    expect(plugin.name).toBe('trail');
  });

  it('stays with a cursor that is fixed to the screen', () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1000);
    plugin = new TrailPlugin();
    cursor = new Cursor({ position: 'fixed' }).use(plugin);
    plugin.onMove(100, 1100);
    plugin.onMove(200, 1200);
    vi.advanceTimersByTime(50);

    // The points are page coordinates, so the drawing itself makes up for the scrolled distance.
    const svg = document.querySelector('svg')!;
    expect(svg.style).toMatchObject({ position: 'fixed', left: '0px', top: '-1000px' });

    vi.restoreAllMocks();
  });

  it('should create trail elements on move', () => {
    plugin = new TrailPlugin();
    cursor = new Cursor();
    cursor.use(plugin);

    // Simulate mouse move
    plugin.onMove(100, 100);

    const trailElements = document.querySelectorAll('svg path');
    expect(trailElements.length).toBeGreaterThan(0);
  });
});
