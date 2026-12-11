import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { SpotlightPlugin } from './SpotlightPlugin.js';

beforeEach(() => {
  document.body.innerHTML = '<button id="target">Target</button>';
  const target = document.querySelector<HTMLElement>('#target');
  target!.getBoundingClientRect = () =>
    ({
      left: 100,
      top: 60,
      right: 220,
      bottom: 110,
      width: 120,
      height: 50,
      x: 100,
      y: 60,
      toJSON: () => {},
    }) as DOMRect;
});

describe('SpotlightPlugin', () => {
  it('installs spotlight helpers onto the cursor', () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    expect(typeof cursor.spotlight).toBe('function');
    expect(typeof cursor.removeSpotlight).toBe('function');
  });

  it('renders a spotlight around a target element', async () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    cursor.spotlight('#target', { padding: 10 });
    await cursor;

    const spotlight = document.querySelector<HTMLElement>('.cursor-js-spotlight');
    expect(spotlight).not.toBeNull();
    expect(spotlight?.style.left).toBe('90px');
    expect(spotlight?.style.top).toBe('50px');
    expect(spotlight?.style.width).toBe('140px');
    expect(spotlight?.style.height).toBe('70px');
  });

  it('removes the spotlight when requested', async () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    cursor.spotlight('#target').removeSpotlight();
    await cursor;

    expect(document.querySelector('.cursor-js-spotlight')).toBeNull();
  });

  it('hides the spotlight when the target cannot be resolved', async () => {
    const cursor = new Cursor();
    cursor.use(new SpotlightPlugin());

    cursor.spotlight('#target').spotlight('#missing-target');
    await cursor;

    expect(document.querySelector('.cursor-js-spotlight')).toBeNull();
  });
});
