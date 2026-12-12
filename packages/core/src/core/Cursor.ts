import { GhostCursor } from './GhostCursor.js';
import { EventDispatcher } from './EventDispatcher.js';
import { createHumanPath } from './utils.js';
import {
  CALM_MOVE_MS,
  createCalmPath,
  naturalMoveTime,
  nextFrame,
  systemPrefersReducedMotion,
} from './motion.js';
import type { CursorPlugin } from '../plugins/CursorPlugin.js';

export type CursorEvent = 'pause' | 'play' | 'destroy' | string;
export type EventCallback = (...args: any[]) => void;
export type CursorStartPoint = { x: number; y: number } | Element | string;

export interface CursorOptions {
  /**
   * Multiplier for how fast the cursor moves. At `1` a move takes 0.3 to 0.8 seconds depending on
   * the distance, at `0.5` twice as long.
   * @default 0.5
   */
  speed?: number;
  /**
   * Moves along a natural, slightly curved path. With `false` the cursor jumps to its target.
   * @default true
   */
  humanize?: boolean;
  /**
   * Exact time of a move in milliseconds, or a function that returns it for a distance in pixels.
   * Replaces the time that `speed` gives.
   */
  moveDuration?: number | ((distance: number) => number);
  /**
   * What to do for people who prefer reduced motion. `'auto'` follows the system setting, `'calm'`
   * always uses the calmer motion and `'ignore'` never does. Calm motion is a short, straight glide
   * instead of a curve; the cursor never disappears from one place to reappear in another.
   * @default 'auto'
   */
  reducedMotion?: 'auto' | 'calm' | 'ignore';
  /**
   * Scale of the cursor.
   * @default 1
   */
  size?: number;
  /** Where the cursor starts. Defaults to the center of the viewport. */
  startPoint?: CursorStartPoint;
}

export interface CursorPoint {
  x: number;
  y: number;
}

class CursorAbortError extends Error {
  constructor() {
    super('Cursor operation aborted.');
    this.name = 'CursorAbortError';
  }
}

export class Cursor {
  public cursor: GhostCursor;
  public state: Record<string, any> = {};
  private options: CursorOptions;
  private promise: Promise<void> = Promise.resolve();
  private plugins: CursorPlugin[] = [];
  public isGlobalPaused = false;
  private isDestroyed = false;
  private abortController = new AbortController();
  private activeDelayResolvers = new Set<() => void>();
  private currentHoveredElement: Element | null = null;
  private listeners: Record<string, EventCallback[]> = {};

  constructor(options: CursorOptions = {}) {
    this.options = {
      speed: 0.5,
      humanize: true,
      size: 1,
      ...options,
    };
    const { startPoint, ...stateOptions } = this.options;
    this.state = { ...stateOptions }; // Everything that setState() can change later
    const initialPosition = this.resolveInitialPosition(startPoint);
    this.cursor = new GhostCursor({
      initialX: initialPosition.x,
      initialY: initialPosition.y,
    });

    if (this.options.size !== undefined) {
      this.cursor.setSize(this.options.size);
    }
  }

  use(plugin: CursorPlugin): this {
    this.plugins.push(plugin);
    plugin.install(this);
    return this;
  }

  getPlugin(name: string): CursorPlugin | undefined {
    return this.plugins.find((p) => p.name === name);
  }

  removePlugin(name: string): this {
    const index = this.plugins.findIndex((p) => p.name === name);
    if (index !== -1) {
      this.plugins[index].onDestroy?.();
      this.plugins.splice(index, 1);
    }
    return this;
  }

  public addStep(task: () => Promise<void>): this {
    return this.enqueue(task);
  }

  private enqueue(task: () => Promise<void>): this {
    this.promise = this.promise.then(async () => {
      if (this.isDestroyed) {
        return;
      }

      try {
        await task();
      } catch (error) {
        if (!(error instanceof CursorAbortError)) {
          throw error;
        }
      }
    });
    return this; // Allows chaining
  }

  private abortActiveWork() {
    this.abortController.abort();

    for (const resolve of this.activeDelayResolvers) {
      resolve();
    }
    this.activeDelayResolvers.clear();
  }

  private throwIfAborted(signal: AbortSignal = this.abortController.signal) {
    if (signal.aborted) {
      throw new CursorAbortError();
    }
  }

  private addAbortListener(signal: AbortSignal, callback: () => void) {
    signal.addEventListener('abort', callback, { once: true });

    return () => {
      signal.removeEventListener('abort', callback);
    };
  }

  private async forEachAbortable<T>(
    items: Iterable<T>,
    callback: (item: T) => Promise<void> | void,
    signal: AbortSignal = this.abortController.signal,
  ) {
    for (const item of items) {
      this.throwIfAborted(signal);
      await callback(item);
    }
  }

  private async waitForDomEvent(
    element: Element,
    eventName: string,
    signal: AbortSignal = this.abortController.signal,
  ) {
    return new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        element.removeEventListener(eventName, handler);
        removeAbortListener();
      };

      const handler = () => {
        cleanup();
        resolve();
      };

      const abort = () => {
        cleanup();
        reject(new CursorAbortError());
      };

      const removeAbortListener = this.addAbortListener(signal, abort);

      this.throwIfAborted(signal);
      element.addEventListener(eventName, handler);
    });
  }

  private async typeIntoElement(
    element: HTMLInputElement | HTMLTextAreaElement,
    text: string,
    delay: number,
    signal: AbortSignal = this.abortController.signal,
  ) {
    await this.delay(delay * 2 + Math.random() * delay, signal); // Initial hesitation before starting to type

    let currentText = element.value; // Cache value to avoid React state sync issues during pauses

    await this.forEachAbortable(text, async (char) => {
      currentText += char;
      EventDispatcher.triggerInputEvent(element, currentText);
      await this.delay(delay / 2 + Math.random() * delay, signal); // Human-like typing delay
    });
  }

  private clearHoveredElement() {
    if (!this.currentHoveredElement) {
      return;
    }

    EventDispatcher.toggleMimicHover(this.currentHoveredElement, false);
    EventDispatcher.triggerMouseEvent(this.currentHoveredElement, 'mouseleave');
    this.currentHoveredElement = null;
  }

  then<TResult1 = void, TResult2 = never>(
    onfulfilled?: ((value: void) => TResult1 | PromiseLike<TResult1>) | undefined | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null,
  ): Promise<TResult1 | TResult2> {
    return this.promise.then(onfulfilled, onrejected);
  }

  private async delay(ms: number, signal: AbortSignal = this.abortController.signal) {
    this.throwIfAborted(signal);

    if (ms <= 0) {
      await new Promise<void>((resolve, reject) => {
        let removeAbortListener = () => {};
        const cleanup = () => {
          clearTimeout(timeoutId);
          removeAbortListener();
        };
        const timeoutId = setTimeout(() => {
          cleanup();
          resolve();
        }, 0); // JSDOM might hang on requestAnimationFrame
        const abort = () => {
          cleanup();
          reject(new CursorAbortError());
        };
        removeAbortListener = this.addAbortListener(signal, abort);

        if (signal.aborted) {
          abort();
        }
      });
      return;
    }

    await this.runFor(ms, undefined, signal);
  }

  /**
   * Lets `ms` milliseconds pass, not counting paused time, and calls `onFrame` on every frame with
   * the progress from 0 to 1. The last call always gets 1, also when `next()` skips the rest.
   */
  private runFor(
    ms: number,
    onFrame?: (progress: number) => void,
    signal: AbortSignal = this.abortController.signal,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let last = performance.now();
      let elapsed = 0;
      let removeAbortListener = () => {};

      const fail = (error: unknown) => {
        if (!this.activeDelayResolvers.delete(finish)) return;
        removeAbortListener();
        reject(error);
      };

      const finish = () => {
        // Settle first: a plugin may call next() or destroy() from the last onFrame.
        if (!this.activeDelayResolvers.delete(finish)) return;
        removeAbortListener();

        try {
          onFrame?.(1);
          this.throwIfAborted(signal);
          resolve();
        } catch (error) {
          reject(error);
        }
      };

      const loop = () => {
        if (!this.activeDelayResolvers.has(finish)) return; // Skipped or aborted

        const now = performance.now();
        if (!this.isGlobalPaused) elapsed += now - last;
        last = now;

        if (elapsed >= ms) {
          finish();
          return;
        }

        if (onFrame && !this.isGlobalPaused) {
          try {
            onFrame(elapsed / ms);
          } catch (error) {
            fail(error);
            return;
          }
        }

        nextFrame(loop);
      };

      this.activeDelayResolvers.add(finish);
      removeAbortListener = this.addAbortListener(signal, () => fail(new CursorAbortError()));
      if (signal.aborted) {
        fail(new CursorAbortError());
        return;
      }
      nextFrame(loop);
    });
  }

  private resolveInitialPosition(startPoint?: CursorStartPoint): { x: number; y: number } {
    if (startPoint && typeof startPoint === 'object' && 'x' in startPoint && 'y' in startPoint) {
      return startPoint;
    }

    const element =
      typeof startPoint === 'string'
        ? document.querySelector(startPoint)
        : startPoint instanceof Element
          ? startPoint
          : null;

    if (element) {
      const rect = element.getBoundingClientRect();
      return {
        x: rect.left + window.scrollX + rect.width / 2,
        y: rect.top + window.scrollY + rect.height / 2,
      };
    }

    return {
      x: window.scrollX + window.innerWidth / 2,
      y: window.scrollY + window.innerHeight / 2,
    };
  }

  // 1. Hover command
  hover(selector: string | Element): this {
    return this.enqueue(async () => {
      await this._hover(selector);
    });
  }

  private async _hover(selector: string | Element) {
    const element = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!element) throw new Error(`Element not found: ${selector}`);

    if (this.currentHoveredElement && this.currentHoveredElement !== element) {
      EventDispatcher.toggleMimicHover(this.currentHoveredElement, false);
      EventDispatcher.triggerMouseEvent(this.currentHoveredElement, 'mouseleave');
    }

    this.currentHoveredElement = element;

    this.plugins.forEach((p) => p.onHoverStart?.(element));
    this.throwIfAborted();

    const rect = element.getBoundingClientRect();
    const targetX = rect.left + window.scrollX + rect.width / 2;
    const targetY = rect.top + window.scrollY + rect.height / 2;

    if (
      rect.top < 0 ||
      rect.bottom > window.innerHeight ||
      rect.left < 0 ||
      rect.right > window.innerWidth
    ) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await this.delay(500);
      const newRect = element.getBoundingClientRect();
      await this.moveGhostCursorTo(
        newRect.left + window.scrollX + newRect.width / 2,
        newRect.top + window.scrollY + newRect.height / 2,
      );
    } else {
      await this.moveGhostCursorTo(targetX, targetY);
    }

    EventDispatcher.toggleMimicHover(element, true);
    EventDispatcher.triggerMouseEvent(element, 'mouseenter');

    // Simulate mouseleave and revert to default state logically when focus is done
    // But since it's a script sequence, we just wait a tiny bit to give the user time
    // and let the next action trigger elements.
    // To restore the default cursor, we trigger an empty state update since ThemePlugin resets on 'default'
    // Usually hover stays until next move. If they want default instantly after it finishes:
    // Actually, in auto mode, it should be naturally handled if we reset state when moving away.
    // Let's explicitly trigger a mouseleave from the previous element if we had one.
    // However, the cleanest way to revert to default is to let the user chain a `move(x,y)` out.
  }

  // 2. Click command
  click(selector: string | Element): this {
    return this.enqueue(async () => {
      await this._click(selector);
    });
  }

  private async _click(selector: string | Element) {
    const element = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!element) throw new Error(`Element not found: ${selector}`);

    await this._hover(element);
    this.plugins.forEach((p) => p.onClickStart?.(element));

    // Give browser a tiny frame window to start rendering visual click
    // effects (like ripple or particles) before synchronously taking focus
    await this.delay(300);

    EventDispatcher.click(element as HTMLElement);
  }

  // 3. Type command
  type(selector: string | Element, text: string, options?: { delay?: number }): this {
    return this.enqueue(async () => {
      const element = typeof selector === 'string' ? document.querySelector(selector) : selector;
      if (!element) throw new Error(`Element not found: ${selector}`);

      await this._click(element);

      this.plugins.forEach((p) => p.onTypeStart?.(text));

      // Typing simulation
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        const delay = options?.delay || 100;
        await this.typeIntoElement(element, text, delay);
      }

      this.plugins.forEach((p) => p.onTypeEnd?.());
    });
  }

  // Utilities
  wait(ms: number): this {
    return this.enqueue(() => this.delay(ms));
  }

  /**
   * Plugin-facing helper for inline waits that should respect pause/abort semantics.
   */
  public async sleep(ms: number): Promise<void> {
    await this.delay(ms);
  }

  /**
   * Plugin-facing helper for inline animated movement that preserves humanized motion.
   */
  public async glideTo(targetX: number, targetY: number): Promise<void> {
    await this.moveGhostCursorTo(targetX, targetY);
  }

  /**
   * Plugin-facing helper for immediate cursor movement with normal move hooks.
   */
  public teleportTo(targetX: number, targetY: number): void {
    this.cursor.moveTo(targetX, targetY);
    this.plugins.forEach((p) => p.onMove?.(targetX, targetY));
    this.clearHoveredElement();
  }

  public getSpeed(): number {
    return this.options.speed ?? 0.5;
  }

  // Flow Control Methods
  pause(): this {
    this.isGlobalPaused = true;
    this.emit('pause');
    this.plugins.forEach((p) => p.onPause?.());
    return this;
  }

  play(): this {
    this.isGlobalPaused = false;
    this.emit('play');
    this.plugins.forEach((p) => p.onResume?.());
    return this;
  }

  stop(): this {
    return this.pause();
  }

  next(): this {
    // Skip current delays/actions if any
    for (const resolve of this.activeDelayResolvers) {
      resolve(); // Advance immediately
    }
    this.activeDelayResolvers.clear();

    // Also resume playing
    this.play();
    return this;
  }

  waitForEvent(selector: string | Element, eventName: string): this {
    return this.enqueue(() => {
      const element = typeof selector === 'string' ? document.querySelector(selector) : selector;

      if (!element) {
        console.warn(`Element not found for waitForEvent: ${selector}`);
        return Promise.resolve();
      }

      return this.waitForDomEvent(element, eventName);
    });
  }

  do(actionFn: (cursor: this) => void): this {
    return this.enqueue(async () => {
      const subQueue: (() => Promise<void>)[] = [];
      const originalEnqueue = this.enqueue;

      // Override enqueue temporarily to push to subQueue
      this.enqueue = (task: () => Promise<void>): this => {
        subQueue.push(task);
        return this;
      };

      try {
        actionFn(this);
        for (const task of subQueue) {
          await task();
        }
      } finally {
        this.enqueue = originalEnqueue; // Restore
      }
    });
  }

  if(conditionFn: () => boolean, actionFn: (cursor: this) => void): this {
    return this.enqueue(async () => {
      if (conditionFn()) {
        const subQueue: (() => Promise<void>)[] = [];
        const originalEnqueue = this.enqueue;

        this.enqueue = (task: () => Promise<void>): this => {
          subQueue.push(task);
          return this;
        };

        try {
          actionFn(this);
          for (const task of subQueue) {
            await task();
          }
        } finally {
          this.enqueue = originalEnqueue;
        }
      }
    });
  }

  until(conditionFn: () => boolean, actionFn: (cursor: this) => void): this {
    return this.enqueue(async () => {
      const checkAndRun = async (): Promise<void> => {
        if (!conditionFn()) {
          const subQueue: (() => Promise<void>)[] = [];
          const originalEnqueue = this.enqueue;

          this.enqueue = (task: () => Promise<void>): this => {
            subQueue.push(task);
            return this;
          };

          try {
            actionFn(this);
            for (const task of subQueue) {
              await task();
            }
          } finally {
            this.enqueue = originalEnqueue;
          }

          await this.delay(0);
          await checkAndRun();
        }
      };
      await checkAndRun();
    });
  }

  move(selectorOrX: string | Element | number, y?: number): this {
    return this.enqueue(async () => {
      let targetX: number;
      let targetY: number;

      if (typeof selectorOrX === 'number' && typeof y === 'number') {
        targetX = selectorOrX;
        targetY = y;
      } else {
        const element =
          typeof selectorOrX === 'string' ? document.querySelector(selectorOrX) : selectorOrX;
        if (!element || !(element instanceof Element))
          throw new Error(`Element not found: ${selectorOrX}`);

        const rect = element.getBoundingClientRect();
        targetX = rect.left + window.scrollX + rect.width / 2;
        targetY = rect.top + window.scrollY + rect.height / 2;
      }

      this.teleportTo(targetX, targetY);
    });
  }

  private async moveGhostCursorTo(targetX: number, targetY: number) {
    this.throwIfAborted();
    this.plugins.forEach((p) => p.onMoveStart?.(targetX, targetY));

    const from = { x: this.cursor.x, y: this.cursor.y };
    const to = { x: targetX, y: targetY };
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const show = ({ x, y }: CursorPoint) => {
      this.cursor.moveTo(x, y);
      this.plugins.forEach((p) => p.onMove?.(x, y));
    };

    if (!this.options.humanize || distance < 1) {
      show(to);
      return;
    }

    const calm = this.usesCalmMotion();
    const path = calm ? createCalmPath(from, to) : createHumanPath(from.x, from.y, to.x, to.y);
    const duration = this.getMoveDuration(distance);

    await this.runFor(calm ? Math.min(duration, CALM_MOVE_MS) : duration, (progress) =>
      show(path(progress)),
    );
  }

  private usesCalmMotion(): boolean {
    const { reducedMotion } = this.options;
    if (reducedMotion === 'calm') return true;
    if (reducedMotion === 'ignore') return false;
    return systemPrefersReducedMotion();
  }

  private getMoveDuration(distance: number): number {
    const { moveDuration } = this.options;
    const custom = typeof moveDuration === 'function' ? moveDuration(distance) : moveDuration;
    if (custom !== undefined && Number.isFinite(custom)) return Math.max(0, custom);

    // A speed of 0 would never arrive.
    return naturalMoveTime(distance) / Math.max(this.getSpeed(), 0.05);
  }

  destroy() {
    if (this.isDestroyed) {
      return;
    }

    this.isDestroyed = true;
    this.abortActiveWork();

    this.clearHoveredElement();

    this.emit('destroy');
    this.plugins.forEach((p) => p.onDestroy?.());
    this.cursor.destroy();
  }

  // Events
  on(event: CursorEvent, callback: EventCallback): this {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
    return this;
  }

  off(event: CursorEvent, callback: EventCallback): this {
    if (!this.listeners[event]) return this;
    this.listeners[event] = this.listeners[event].filter((cb) => cb !== callback);
    return this;
  }

  public async emitAsync(event: CursorEvent, ...args: any[]): Promise<void> {
    if (this.listeners[event]) {
      await Promise.all(this.listeners[event].map((cb) => cb(...args)));
    }
  }

  public emit(event: CursorEvent, ...args: any[]) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((cb) => cb(...args));
    }
  }

  setState(newState: Record<string, any>): this {
    return this.do(async () => {
      const oldState = { ...this.state };
      this.state = { ...this.state, ...newState };

      if (newState.speed !== undefined) {
        this.options.speed = newState.speed;
      }
      if (newState.humanize !== undefined) {
        this.options.humanize = newState.humanize;
      }
      if ('moveDuration' in newState) {
        this.options.moveDuration = newState.moveDuration;
      }
      if (newState.reducedMotion !== undefined) {
        this.options.reducedMotion = newState.reducedMotion;
      }
      if (newState.size !== undefined) {
        this.cursor.setSize(newState.size);
      }

      for (const plugin of this.plugins) {
        if (plugin.onStateChange) {
          plugin.onStateChange(this.state, oldState);
        }
      }
    });
  }
}
