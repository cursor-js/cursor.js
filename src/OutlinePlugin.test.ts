import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Cursor } from '@cursor.js/core';
import { OutlinePlugin } from './OutlinePlugin';

/* DOM mock (mocking getBoundingClientRect is required) */
beforeEach(() => {
  document.body.innerHTML = '<div id="target" style="width: 100px; height: 100px;"></div>';
  const target = document.getElementById('target')!;
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
    width: 100,
    height: 100,
    top: 50,
    left: 50,
    bottom: 150,
    right: 150,
    x: 50,
    y: 50,
    toJSON: () => {}
  });

  vi.useFakeTimers();
});

describe('OutlinePlugin', () => {
  it('should install outline plugins onto cursor instance', () => {
    const cursor = new Cursor();
    cursor.use(new OutlinePlugin());

    expect((cursor as any).outlineCircle).toBeDefined();
    expect((cursor as any).outlineUnderline).toBeDefined();
  });

  it('should execute outlineCircle and simulate movement', async () => {
    const cursor = new Cursor();
    const plugin = new OutlinePlugin({ resolution: 2 });
    cursor.use(plugin);
    
    const moveSpy = vi.spyOn(cursor.cursor, 'moveTo');

    (cursor as any).outlineCircle('#target', { duration: 10 });
    
    await vi.runAllTimersAsync();
    
    expect(moveSpy).toHaveBeenCalled();
  });

  it('should execute outlineUnderline with loopCount', async () => {
    const cursor = new Cursor();
    const plugin = new OutlinePlugin({ resolution: 2 });
    cursor.use(plugin);
    
    const moveSpy = vi.spyOn(cursor.cursor, 'moveTo');

    (cursor as any).outlineUnderline('#target', { duration: 10, loopCount: 2 });
    
    await vi.runAllTimersAsync();
    
    expect(moveSpy).toHaveBeenCalled();
  });

  it('should stop drawing when destroyed', async () => {
    const cursor = new Cursor();
    const plugin = new OutlinePlugin({ resolution: 10 });
    cursor.use(plugin);

    (cursor as any).outlineCircle('#target', { duration: 1000 });
    
    // Yarı yolda yok et
    setTimeout(() => {
      cursor.destroy();
    }, 200);
    
    await vi.runAllTimersAsync();

    // Destroy edildikten sonra move bitmiş olmalı, tam adım atmamış olmalı
    expect(plugin['isDestroyed']).toBe(true);
  });
});
