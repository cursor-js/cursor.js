import { FADE_MS, GhostCursor } from './GhostCursor.js';
import { EventDispatcher, type PointerPosition } from './EventDispatcher.js';
import { elementAt, isElement, withAncestors } from './dom.js';
import { startDrag } from './drag.js';
import { createKeyboard, pressKeys, type Keyboard } from './keyboard.js';
import { listenForPress } from './press.js';
import { observeMovement } from './movement.js';
import {
  centerOf,
  findElement,
  isOutOfView,
  isVisible,
  resolveTarget,
  stateOf,
  targetNotFound,
  type CursorTarget,
  type ElementTarget,
} from './targets.js';
import { createHumanPath } from './utils.js';
import {
  CALM_MOVE_MS,
  createCalmPath,
  naturalMoveTime,
  nextFrame,
  systemPrefersReducedMotion,
} from './motion.js';
import type { CursorPlugin } from '../plugins/CursorPlugin.js';

export type CursorEvent = 'pause' | 'play' | 'next' | 'cancel' | 'destroy' | string;
export type EventCallback = (...args: any[]) => void;
/** A position on the page or a target. */
export type CursorStartPoint = { x: number; y: number } | CursorTarget;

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
   * Milliseconds between the arrival on an element and the press. Effects such as a ripple start in
   * this time. With `0` the button goes down at once, for example to match a recorded voice.
   * @default 300
   */
  pressDelay?: number;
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
  /**
   * How the cursor element is placed. `'absolute'` keeps it on the page, so it scrolls along.
   * `'fixed'` keeps it on the screen like a real mouse; use it when the `<body>` has an offset or
   * scrolls itself. In both cases the cursor stays on the element it hovers.
   * @default 'absolute'
   */
  position?: 'absolute' | 'fixed';
  /**
   * The `z-index` of the cursor element.
   * @default 999999
   */
  zIndex?: number;
  /** Where the cursor starts. Without one, or when it is not found, the center of the viewport. */
  startPoint?: CursorStartPoint | null;
}

export interface CursorPoint {
  x: number;
  y: number;
}

export interface WaitForOptions {
  /**
   * What to wait for: an element that is `'visible'`, one that is in the page even if it is hidden
   * (`'attached'`), or that no visible element matches any more (`'hidden'`).
   * @default 'visible'
   */
  state?: 'visible' | 'attached' | 'hidden';
  /**
   * Milliseconds until the step fails with an error. Paused time does not count. Use `Infinity` to
   * wait as long as it takes.
   * @default 10000
   */
  timeout?: number;
}

export interface WaitForPressOptions {
  /**
   * The cursor swells and shrinks gently while it waits, to show that it is the turn of the person.
   * It never does with reduced motion.
   * @default true
   */
  pulse?: boolean;
}

/** A distance in pixels from where the drag starts. */
export interface DragDistance {
  dx?: number;
  dy?: number;
}

export interface DragOptions {
  /**
   * Milliseconds that the button is down before the cursor moves. A list that starts to sort on a
   * long press needs a little more than its own delay.
   * @default 150
   */
  hold?: number;
  /** Exact time of the way in milliseconds. Without it, it takes as long as any other move. */
  duration?: number;
}

/** How often a running step checks whether the hovered element moved. */
const FOLLOW_MS = 50;

/** How often waitFor() looks at the page. */
const WAIT_POLL_MS = 50;

/** How long a click holds the button down. */
const PRESS_MS = 60;

/** How long the page gets to notice where a drag has arrived before the button comes up. */
const DROP_SETTLE_MS = 100;

/** The part of the time for a letter during which its key is down. */
const KEY_DOWN_SHARE = 0.4;

/** How long the page gets to react after the pointer left an element. */
const LEAVE_SETTLE_MS = 30;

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
  /** Collects the steps that a callback adds, instead of the queue. */
  private recording: Array<() => Promise<void>> | null = null;
  private pendingSteps = 0;
  private hasFailed = false;
  private hasWarnedAboutAwait = false;
  private plugins: CursorPlugin[] = [];
  public isGlobalPaused = false;
  private isDestroyed = false;
  /** Goes up with `cancel()`. The steps that were added before do not run any more. */
  private round = 0;
  private isStepRunning = false;
  private abortController = new AbortController();
  private activeDelayResolvers = new Set<() => void>();
  private currentHoveredElement: Element | null = null;
  /** What the cursor stays on while the page moves. */
  private anchor: CursorTarget | null = null;
  private stopFollowing: (() => void) | null = null;
  /** The element the simulated pointer is on, followed by its ancestors. */
  private pointerPath: Element[] = [];
  private listeners: Record<string, EventCallback[]> = {};

  constructor(options: CursorOptions = {}) {
    this.options = {
      speed: 0.5,
      humanize: true,
      size: 1,
      ...options,
    };
    const { startPoint, position, zIndex, ...stateOptions } = this.options;
    this.state = { ...stateOptions }; // Everything that setState() can change later
    const initialPosition = this.resolveInitialPosition(startPoint);
    this.cursor = new GhostCursor({
      initialX: initialPosition.x,
      initialY: initialPosition.y,
      position,
      zIndex,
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
    if (this.recording) {
      this.recording.push(task);
      return this;
    }

    // A step that fails skips the steps behind it. The ones that are added afterwards start anew.
    if (this.hasFailed) {
      this.hasFailed = false;
      this.promise = Promise.resolve();
    }

    this.pendingSteps++;
    const { round } = this;
    this.promise = this.promise.then(async () => {
      if (this.isDestroyed || round !== this.round) {
        this.pendingSteps--;
        return;
      }

      const followTimer = setInterval(this.followAnchor, FOLLOW_MS);
      this.isStepRunning = true;
      try {
        await this.runStep(task);
        this.pendingSteps--;
      } catch (error) {
        // Nobody waits for the outcome of a step that was cancelled.
        if (error instanceof CursorAbortError || round !== this.round) {
          this.pendingSteps--;
          return;
        }

        this.hasFailed = true;
        this.pendingSteps = 0;
        this.plugins.forEach((p) => p.onError?.(error));
        throw error;
      } finally {
        clearInterval(followTimer);
        this.isStepRunning = false;
        this.renewAfterCancel();
      }
    });
    return this; // Allows chaining
  }

  private async runStep(step: () => Promise<void>) {
    this.throwIfAborted();
    // Paused time does not count, so this lasts until the cursor plays again.
    if (this.isGlobalPaused) await this.runFor(1);
    await step();
  }

  private abortActiveWork() {
    this.abortController.abort();

    for (const resolve of this.activeDelayResolvers) {
      resolve();
    }
    this.activeDelayResolvers.clear();
  }

  /**
   * Lets steps run again after `cancel()`. Only when the cancelled step has ended: until then, all
   * that it still wants to do has to fail.
   */
  private renewAfterCancel() {
    if (this.isStepRunning || this.isDestroyed || !this.abortController.signal.aborted) return;
    this.abortController = new AbortController();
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

  /**
   * Waits until `start` calls its callback, `next()` skips the wait, or `cancel()` or `destroy()`
   * aborts it. `start` returns a function that cleans up.
   */
  private waitUntil(start: (done: (error?: Error) => void) => () => void): Promise<void> {
    const { signal } = this.abortController;

    return new Promise<void>((resolve, reject) => {
      let cleanup = () => {};
      let removeAbortListener = () => {};

      const settle = (error?: Error) => {
        if (!this.activeDelayResolvers.delete(skip)) return;
        removeAbortListener();
        cleanup();
        if (error) reject(error);
        else resolve();
      };
      const skip = () => settle();

      this.activeDelayResolvers.add(skip);
      removeAbortListener = this.addAbortListener(signal, () => settle(new CursorAbortError()));
      if (signal.aborted) {
        settle(new CursorAbortError());
        return;
      }

      cleanup = start(settle);
      if (!this.activeDelayResolvers.has(skip)) cleanup(); // It was done right away
    });
  }

  private waitForState(
    target: CursorTarget,
    { state = 'visible', timeout = 10_000 }: WaitForOptions = {},
  ): Promise<void> {
    const isReached = () => {
      const { isAttached, isVisible } = stateOf(target);
      if (state === 'attached') return isAttached;
      return isVisible === (state === 'visible');
    };

    return this.waitUntil((done) => {
      let last = performance.now();
      let waited = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;

      const check = () => {
        const now = performance.now();
        if (!this.isGlobalPaused) {
          waited += now - last;
          try {
            if (isReached()) return done();
          } catch (error) {
            return done(error as Error); // The target is a function that throws
          }
          if (waited >= timeout) {
            const name = typeof target === 'string' ? target : 'the target';
            const still = state === 'hidden' ? 'still visible' : `not ${state}`;
            return done(new Error(`Waited ${timeout} ms, but ${name} is ${still}.`));
          }
        }
        last = now;
        timer = setTimeout(check, WAIT_POLL_MS);
      };

      check();
      return () => clearTimeout(timer);
    });
  }

  private async typeOn(keyboard: Keyboard, text: string, delay: number) {
    await this.delay(delay * 2 + Math.random() * delay); // Initial hesitation before starting to type

    await this.forEachAbortable(text, async (character) => {
      if (keyboard.isTakenOver()) return;
      const { key, release } = keyboard.press(character);
      this.plugins.forEach((p) => p.onKeyDown?.(key));

      let isDown = true;
      const letGo = () => {
        if (!isDown) return;
        isDown = false;
        release();
        this.plugins.forEach((p) => p.onKeyUp?.(key));
      };

      try {
        const pause = delay / 2 + Math.random() * delay; // Human-like typing delay
        if (pause <= 0) await this.delay(0);
        else await this.runFor(pause, (progress) => progress >= KEY_DOWN_SHARE && letGo());
      } finally {
        letGo();
      }
    });
  }

  /** Keeps the cursor on a target whatever moves it, or lets it go with `null`. */
  private setAnchor(target: CursorTarget | null) {
    this.stopFollowing?.();
    this.stopFollowing = null;
    this.anchor = target;
    if (!target) return;

    // Scroll events do not bubble; capturing hears every scroll container.
    const scrolling = { capture: true, passive: true };
    document.addEventListener('scroll', this.followAnchor, scrolling);
    window.addEventListener('resize', this.followAnchor);
    const stopWatching =
      isElement(target) && target.ownerDocument === document
        ? observeMovement(target, this.followAnchor)
        : this.lookAgain();

    this.stopFollowing = () => {
      document.removeEventListener('scroll', this.followAnchor, scrolling);
      window.removeEventListener('resize', this.followAnchor);
      stopWatching();
    };
  }

  /**
   * Nothing tells when a place without an element or a frame moves, so it is looked up again and
   * again: now and then while it rests, and on every frame while it moves.
   */
  private lookAgain(): () => void {
    let isStopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const look = () => {
      if (isStopped) return;
      const { x, y } = this.cursor;
      this.followAnchor();
      if (isStopped) return;

      if (x !== this.cursor.x || y !== this.cursor.y) nextFrame(look);
      else timer = setTimeout(look, FOLLOW_MS);
    };

    timer = setTimeout(look, FOLLOW_MS);
    return () => {
      isStopped = true;
      clearTimeout(timer);
    };
  }

  private followAnchor = () => {
    let point: CursorPoint | null;
    try {
      point = this.anchor ? this.locate(this.anchor) : null;
    } catch (error) {
      // The target is a function that throws. Let it go, to report the error only once.
      this.setAnchor(null);
      throw error;
    }

    if (!point || Math.hypot(point.x - this.cursor.x, point.y - this.cursor.y) < 0.5) return;
    this.showAt(point);
  };

  /** The middle of a target on the page, or `null` while it is hidden or gone. */
  private locate(target: CursorTarget): CursorPoint | null {
    const center = centerOf(target);
    return center && { x: center.x + window.scrollX, y: center.y + window.scrollY };
  }

  private showAt({ x, y }: CursorPoint) {
    this.cursor.moveTo(x, y);
    this.plugins.forEach((p) => p.onMove?.(x, y));
  }

  private setHoveredElement(element: Element | null) {
    this.setAnchor(null);
    if (this.currentHoveredElement && this.currentHoveredElement !== element) {
      EventDispatcher.toggleMimicHover(this.currentHoveredElement, false);
    }
    this.currentHoveredElement = element;
  }

  /** The element the pointer is on. Falls back to the closest ancestor that is still in the page. */
  private get pointerElement(): Element | null {
    return this.pointerPath.find((element) => element.isConnected) ?? null;
  }

  /** Where the cursor is in the window. */
  private get pointerPosition(): PointerPosition {
    return {
      clientX: this.cursor.x - window.scrollX,
      clientY: this.cursor.y - window.scrollY,
    };
  }

  private movePointerTo(element: Element | null) {
    const from = this.pointerElement;
    this.pointerPath = withAncestors(element);
    EventDispatcher.movePointer(from, element, this.pointerPosition);
  }

  /**
   * What a mouse touches where the cursor points at an element: something in it, something else that
   * covers it, or the element.
   */
  private touchedOn(element: Element): Element {
    if (!this.locate(element)) return element; // It has no place, so nothing can be there
    const { clientX, clientY } = this.pointerPosition;
    const touched = elementAt(clientX, clientY, element);
    if (!touched || withAncestors(touched).includes(element)) return touched ?? element;

    // A mouse goes past these, but nothing covers them. Demos use it to keep people out.
    const isOpen = isVisible(element) && getComputedStyle(element).pointerEvents !== 'none';
    return isOpen && !withAncestors(element).includes(touched) ? touched : element;
  }

  /** Takes the pointer off the hovered element when the cursor goes to a place, not an element. */
  private leaveHoveredElement() {
    this.setHoveredElement(null);
    if (this.pointerElement) this.movePointerTo(document.body);
  }

  /**
   * Takes the pointer off the elements that do not contain the next target. It travels on the
   * closest common ancestor, so a menu does not close on the way from its button to its items.
   */
  private leaveTowards(target: Element) {
    // Like a mouse, the first time it comes in over the page and not out of nowhere.
    if (!this.pointerElement) this.movePointerTo(document.body);

    const way = withAncestors(target);
    const common = this.pointerPath.find((element) => way.includes(element));
    if (common !== this.pointerElement) this.movePointerTo(common ?? null);
  }

  /**
   * A promise for the sequence: it resolves when every step so far is done and rejects when a step
   * fails. The steps behind a failed one are skipped; steps that you add afterwards run again. Read
   * it again after you add steps.
   */
  get finished(): Promise<void> {
    return this.promise;
  }

  /**
   * @deprecated A cursor is not a promise any more; use `cursor.finished`. This is always
   * `undefined`. It only exists to warn code for 0.x, which would go on without waiting.
   */
  get then(): undefined {
    if (this.pendingSteps > 0 && !this.hasWarnedAboutAwait) {
      this.hasWarnedAboutAwait = true;
      console.warn(
        '[cursor.js] `await cursor` does not wait for the sequence since version 1.0. ' +
          'Use `await cursor.finished`. See https://cursor-js.vercel.app/docs/core-api/finished',
      );
    }
    return undefined;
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

  private resolveInitialPosition(startPoint?: CursorStartPoint | null): CursorPoint {
    const isPosition =
      startPoint &&
      typeof startPoint === 'object' &&
      !(startPoint instanceof Element) &&
      !('getBoundingClientRect' in startPoint);
    if (isPosition) return startPoint;

    return (
      (startPoint && this.locate(startPoint)) || {
        x: window.scrollX + window.innerWidth / 2,
        y: window.scrollY + window.innerHeight / 2,
      }
    );
  }

  // 1. Hover command
  /**
   * Moves to a target and stays on it, also when it moves. An element is hovered as by a mouse. For
   * a place without an element the cursor only points at it and what is below notices nothing.
   */
  hover(target: CursorTarget): this {
    return this.enqueue(async () => {
      const found = resolveTarget(target);
      if (!found) throw targetNotFound(target);
      await (isElement(found) ? this._hover(found) : this.pointAt(target));
    });
  }

  private async _hover(element: Element) {
    this.setHoveredElement(element);
    this.leaveTowards(element);

    this.plugins.forEach((p) => p.onHoverStart?.(element));
    this.throwIfAborted();

    await this.scrollTo(element);
    await this.travelTo(element);
    if (!element.isConnected) {
      this.setHoveredElement(null);
      return;
    }

    // The hover stays until the cursor goes somewhere else.
    EventDispatcher.toggleMimicHover(element, true);
    this.movePointerTo(this.touchedOn(element));
    this.setAnchor(element);
  }

  /** Scrolls the page to an element that is out of view. */
  private async scrollTo(element: Element) {
    if (!isOutOfView(element)) return;
    element.scrollIntoView({
      behavior: this.usesCalmMotion() ? 'instant' : 'smooth',
      block: 'center',
    });
    await this.delay(500);
  }

  /**
   * Moves to a target and stays on it, but does not touch it: what is below gets no events, so no
   * tooltip or submenu opens. Scrolls to an element that is out of view.
   */
  point(target: CursorTarget): this {
    return this.enqueue(async () => {
      const found = resolveTarget(target);
      if (!found) throw targetNotFound(target);
      await this.pointAt(isElement(found) ? found : target);
    });
  }

  private async pointAt(target: CursorTarget) {
    this.leaveHoveredElement();
    if (isElement(target)) await this.scrollTo(target);
    await this.travelTo(target);
    this.setAnchor(target);
  }

  /** Moves to a target. While it is hidden or gone, the last known place counts. */
  private async travelTo(target: CursorTarget) {
    let lastPoint = { x: this.cursor.x, y: this.cursor.y };
    await this.moveGhostCursorTo(() => (lastPoint = this.locate(target) ?? lastPoint));
  }

  /** The element that a step acts on. */
  private requireElement(target: ElementTarget, step: string): Element {
    const found = resolveTarget(target);
    if (!found) throw targetNotFound(target);
    if (!isElement(found)) {
      throw new Error(`${step} needs an element, but the target is only a place on the page.`);
    }
    return found;
  }

  // 2. Click command
  click(target: ElementTarget): this {
    return this.enqueue(async () => {
      await this._click(this.requireElement(target, 'click()'));
    });
  }

  private async _click(element: Element) {
    const touched = await this.getReadyToPress(element);
    if (!touched) return;

    const release = EventDispatcher.press(touched, this.pointerPosition);
    // Libraries render the menu they open on the press before the button comes up again.
    await this.whilePressed(element, release, () => this.delay(PRESS_MS));
  }

  /**
   * Goes to an element and waits a moment. Returns what the press will reach, or `null` when the
   * element was removed on the way.
   */
  private async getReadyToPress(element: Element): Promise<Element | null> {
    await this._hover(element);
    this.plugins.forEach((p) => p.onClickStart?.(element));

    // Visual effects, such as a ripple or particles, start before the page is busy with the press.
    await this.delay(this.options.pressDelay ?? 300);
    if (!element.isConnected) return null;

    this.followAnchor();
    const touched = this.touchedOn(element);
    // The page can put something else under the cursor in the meantime.
    if (touched !== this.pointerElement) this.movePointerTo(touched);
    if (!withAncestors(touched).includes(element)) {
      this.plugins.forEach((p) => p.onMiss?.(element, touched));
    }
    return touched;
  }

  /** Lets the button go after `action`, also when it does not get to its end. */
  private async whilePressed(
    element: Element,
    release: (outcome?: 'cancel') => void,
    action: () => Promise<void>,
  ) {
    this.plugins.forEach((p) => p.onPress?.(element));
    let isDone = false;
    try {
      await action();
      isDone = true;
    } finally {
      release(isDone ? undefined : 'cancel');
      if (!this.isDestroyed) this.plugins.forEach((p) => p.onRelease?.(element));
    }
  }

  /**
   * Presses an element, moves with the button down to a target or by a distance, and lets go there.
   * The goal is looked up once, when the cursor sets off. The page has to work with pointer or
   * mouse events; browsers do not let a script start the native drag of `draggable` elements.
   */
  drag(target: ElementTarget, to: CursorTarget | DragDistance, options: DragOptions = {}): this {
    return this.enqueue(async () => {
      const element = this.requireElement(target, 'drag()');
      const touched = await this.getReadyToPress(element);
      if (!touched) return;

      const drag = startDrag(touched, this.pointerPosition);
      const move = () => {
        this.pointerPath = withAncestors(drag.moveTo(this.pointerPosition));
      };
      const release = (outcome?: 'cancel') => {
        const below = drag.release(outcome);
        this.pointerPath = withAncestors(below);
        if (!this.pointerPath.includes(element)) this.setHoveredElement(null);
      };

      this.setAnchor(null); // The element comes along now, and not the other way around
      await this.whilePressed(element, release, async () => {
        await this.delay(options.hold ?? 150);
        const goal = this.goalOf(to);
        await this.moveGhostCursorTo(() => goal, { duration: options.duration, onMove: move });
        await this.delay(DROP_SETTLE_MS);
        move();
      });
    });
  }

  /** Where a drag ends on the page. */
  private goalOf(to: CursorTarget | DragDistance): CursorPoint {
    if (typeof to === 'object' && !isElement(to) && ('dx' in to || 'dy' in to)) {
      return { x: this.cursor.x + (to.dx ?? 0), y: this.cursor.y + (to.dy ?? 0) };
    }
    const point = this.locate(to as CursorTarget);
    if (!point) throw targetNotFound(to as CursorTarget);
    return point;
  }

  // 3. Type command
  /**
   * Clicks a text field or an editable element and types at its end, key by key. `delay` is the
   * average time for a letter in milliseconds, 100 by default; with 0 there is no pause. When a
   * person writes there in the meantime, the step ends and leaves the text to them.
   */
  type(target: ElementTarget, text: string, options?: { delay?: number }): this {
    return this.enqueue(async () => {
      const element = this.requireElement(target, 'type()');

      await this._click(element);
      // The click went to something that covers the field, but the keys are for the field.
      if (!this.pointerPath.includes(element)) {
        (element as HTMLElement).focus?.({ preventScroll: true });
      }

      this.plugins.forEach((p) => p.onTypeStart?.(text));
      const keyboard = createKeyboard(element);
      try {
        if (keyboard) await this.typeOn(keyboard, text, options?.delay ?? 100);
      } finally {
        keyboard?.finish();
        if (!this.isDestroyed) this.plugins.forEach((p) => p.onTypeEnd?.());
      }
    });
  }

  /**
   * Presses a key where the focus is, such as `Escape`, `ArrowDown` or `Control+k`. Only the page
   * reacts to it: browsers do nothing themselves for a key from a script, so `Tab` does not move the
   * focus and a letter is not written.
   */
  key(keys: string): this {
    return this.enqueue(async () => {
      const { key, release } = pressKeys(keys);
      this.plugins.forEach((p) => p.onKeyDown?.(key));
      try {
        await this.delay(PRESS_MS);
      } finally {
        release();
        this.plugins.forEach((p) => p.onKeyUp?.(key));
      }
    });
  }

  /** Fades the cursor out. It keeps its place, and the steps that follow run as usual. */
  hide(): this {
    return this.enqueue(async () => {
      this.cursor.hide();
      await this.delay(FADE_MS);
    });
  }

  /** Fades the cursor in again after `hide()`. */
  show(): this {
    return this.enqueue(async () => {
      this.cursor.show();
      await this.delay(FADE_MS);
    });
  }

  // Utilities
  wait(ms: number): this {
    return this.enqueue(() => this.delay(ms));
  }

  /**
   * Plugin-facing helper that resolves a target the way the cursor does: the first visible match of
   * a selector, or the first match when none is visible.
   */
  public findElement(target: ElementTarget): Element | null {
    return findElement(target);
  }

  /**
   * Plugin-facing helper that calls `listener` each time a person presses a control, also when the
   * control swallows the click. Returns a function that stops listening.
   */
  public listenForPress(
    target: ElementTarget,
    listener: (event: Event, element: Element) => void,
  ): () => void {
    return listenForPress(target, listener);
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
    this.leaveHoveredElement();
    await this.moveGhostCursorTo(() => ({ x: targetX, y: targetY }));
  }

  /**
   * Plugin-facing helper for immediate cursor movement with normal move hooks.
   */
  public teleportTo(targetX: number, targetY: number): void {
    this.showAt({ x: targetX, y: targetY });
    this.leaveHoveredElement();
  }

  public getSpeed(): number {
    return this.options.speed ?? 0.5;
  }

  // Flow Control Methods
  /** Freezes the sequence at once, wherever it is, until `play()`. */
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

  /** The same as `pause()`. To end a sequence for good, use `destroy()`. */
  stop(): this {
    return this.pause();
  }

  /**
   * Ends what the cursor waits for right now, such as a `wait()`, a movement or `waitForPress()`,
   * and goes on. The step itself still comes to its end: a click on its way presses at once. To stop
   * it, use `cancel()`.
   */
  next(): this {
    // Skip current delays/actions if any
    for (const resolve of this.activeDelayResolvers) {
      resolve(); // Advance immediately
    }
    this.activeDelayResolvers.clear();
    this.emit('next');

    // Also resume playing
    this.play();
    return this;
  }

  /**
   * Ends the running step wherever it is and drops the steps that wait. A press that has begun ends
   * without a click. The cursor stays where it is, and steps that you add afterwards run.
   */
  cancel(): this {
    if (this.isDestroyed) return this;
    this.round++;

    // What a callback of do() adds from here on is new, so it goes to the queue.
    if (this.recording) this.recording.length = 0;
    this.recording = null;

    this.abortActiveWork();
    this.renewAfterCancel();
    this.emit('cancel');
    return this;
  }

  /**
   * Waits until an element is visible, for example one that the last click opened. Can also wait
   * until it is in the page or until it is gone.
   */
  waitFor(target: CursorTarget, options?: WaitForOptions): this {
    return this.enqueue(() => this.waitForState(target, options));
  }

  /**
   * Shows a control to the person and waits until they press it, with a mouse, touch or keyboard.
   * Waits for the control to appear first. A press that comes before the cursor arrives counts.
   */
  waitForPress(target: ElementTarget, { pulse = true }: WaitForPressOptions = {}): this {
    return this.enqueue(async () => {
      let pressed = false;
      let stopListening = () => {};
      let stopPulse = () => {};

      const press = this.waitUntil((done) => {
        stopListening = done;
        return this.listenForPress(target, () => {
          pressed = true;
          done();
        });
      });

      const show = async () => {
        await this.waitForState(target, { timeout: Infinity });
        const element = findElement(target);
        if (element && !pressed) await this._hover(element);
        if (pulse && !pressed && !this.usesCalmMotion()) stopPulse = this.cursor.pulse();
      };

      try {
        await Promise.all([
          press,
          show().catch((error) => {
            stopListening();
            throw error;
          }),
        ]);
      } finally {
        stopPulse();
      }
    });
  }

  /**
   * Waits until an event reaches an element. The element can appear later. To wait for a person to
   * press a control, use `waitForPress()`: not every press ends in a `click`.
   */
  waitForEvent(target: ElementTarget, eventName: string): this {
    return this.enqueue(() => {
      if (!findElement(target)) {
        const name = typeof target === 'string' ? target : 'the target';
        console.warn(`waitForEvent: ${name} is not in the page yet; waiting for it.`);
      }

      return this.waitUntil((done) => {
        // The next step starts when the page has handled the event.
        const finish = () => setTimeout(() => done(), 0);

        if (isElement(target)) {
          const handler = () => void finish();
          target.addEventListener(eventName, handler);
          return () => target.removeEventListener(eventName, handler);
        }

        const handler = (event: Event) => {
          const element = findElement(target);
          const path = event.composedPath();
          if (element && (event.bubbles ? path.includes(element) : path[0] === element)) finish();
        };
        document.addEventListener(eventName, handler, true);
        return () => document.removeEventListener(eventName, handler, true);
      });
    });
  }

  do(actionFn: (cursor: this) => void): this {
    return this.enqueue(() => this.runSteps(actionFn));
  }

  if(conditionFn: () => boolean, actionFn: (cursor: this) => void): this {
    return this.enqueue(async () => {
      if (conditionFn()) await this.runSteps(actionFn);
    });
  }

  until(conditionFn: () => boolean, actionFn: (cursor: this) => void): this {
    return this.enqueue(async () => {
      while (!conditionFn()) {
        await this.runSteps(actionFn);
        await this.delay(0);
      }
    });
  }

  /**
   * Calls a callback and runs the steps that it adds. Only the callback itself is recorded: a step
   * that comes from elsewhere in the meantime goes to the end of the queue.
   */
  private async runSteps(actionFn: (cursor: this) => void) {
    const steps: Array<() => Promise<void>> = [];
    const outer = this.recording;
    this.recording = steps;
    try {
      actionFn(this);
    } finally {
      this.recording = outer;
    }

    this.throwIfAborted(); // The callback can cancel the sequence that it is in
    for (const step of steps) await this.runStep(step);
  }

  move(targetOrX: CursorTarget | number, y?: number): this {
    return this.enqueue(async () => {
      let point: CursorPoint;

      if (typeof targetOrX === 'number') {
        point = { x: targetOrX, y: y ?? this.cursor.y };
      } else {
        if (!resolveTarget(targetOrX)) throw targetNotFound(targetOrX);
        // While the target is hidden, the cursor stays where it is.
        point = this.locate(targetOrX) ?? { x: this.cursor.x, y: this.cursor.y };
      }

      const leaves = this.pointerElement !== null;
      this.teleportTo(point.x, point.y);

      if (leaves) {
        // A mouse keeps sending moves. Tooltips wait for one after the pointer left them.
        await this.delay(LEAVE_SETTLE_MS);
        this.movePointerTo(this.pointerElement);
      }
    });
  }

  /** Moves to a target that is located again on every frame, because it can move as well. */
  private async moveGhostCursorTo(
    getTarget: () => CursorPoint,
    {
      duration: exactDuration,
      onMove = () => {
        if (this.pointerElement) this.movePointerTo(this.pointerElement);
      },
    }: { duration?: number; onMove?: () => void } = {},
  ) {
    this.throwIfAborted();

    const from = { x: this.cursor.x, y: this.cursor.y };
    const to = getTarget();
    this.plugins.forEach((p) => p.onMoveStart?.(to.x, to.y));

    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const show = (point: CursorPoint) => {
      this.showAt(point);
      onMove();
    };

    if (!this.options.humanize || distance < 1) {
      show(to);
      return;
    }

    const calm = this.usesCalmMotion();
    const path = calm ? createCalmPath(from, to) : createHumanPath(from.x, from.y, to.x, to.y);
    const duration = exactDuration ?? this.getMoveDuration(distance);

    const steering = { x: 0, y: 0 };
    let lastProgress = 0;

    await this.runFor(calm ? Math.min(duration, CALM_MOVE_MS) : duration, (progress) => {
      // Spreads the distance that the target moved over the time that is left.
      const share = progress < 1 ? (progress - lastProgress) / (1 - lastProgress) : 1;
      const target = getTarget();
      steering.x += (target.x - to.x - steering.x) * share;
      steering.y += (target.y - to.y - steering.y) * share;
      lastProgress = progress;

      const point = path(progress);
      show({ x: point.x + steering.x, y: point.y + steering.y });
    });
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

    this.setHoveredElement(null);
    if (this.pointerElement) this.movePointerTo(null);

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
      if ('pressDelay' in newState) {
        this.options.pressDelay = newState.pressDelay;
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
