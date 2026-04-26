import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { TrailPlugin } from './TrailPlugin';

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

  it('should create trail elements on move', () => {
    plugin = new TrailPlugin();
    cursor = new Cursor();
    cursor.use(plugin);

    // Simulate mouse move
    plugin.onMove(100, 100);

    const trailElements = document.querySelectorAll('.cursor-js-trail');
    expect(trailElements.length).toBeGreaterThan(0);
  });
});
