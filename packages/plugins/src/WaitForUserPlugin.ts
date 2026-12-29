import type { Cursor, CursorPlugin } from '@cursor.js/core';
import { SpotlightPlugin, type SpotlightOptions } from './SpotlightPlugin.js';

export type WaitForUserReason = 'event' | 'predicate' | 'manual' | 'timeout' | 'cancel';
export type WaitForUserEvent =
  | 'press'
  | 'click'
  | 'dblclick'
  | 'input'
  | 'change'
  | 'submit'
  | 'keydown'
  | string;
export type WaitForUserPosition = 'cursor' | 'bottom' | 'center' | 'subtitle';

export interface WaitForUserResult {
  reason: WaitForUserReason;
  event?: Event;
  target?: EventTarget | null;
  value?: unknown;
}

export interface WaitForUserContext {
  cursor: Cursor;
  target: HTMLElement | null;
  overlayElement: HTMLElement | null;
  panelElement: HTMLElement | null;
  spotlightElement: HTMLElement | null;
  spotlightPlugin: SpotlightPlugin | null;
  lastEvent: Event | null;
}

export interface WaitForUserSpeechOptions {
  waitUntilFinished?: boolean;
  [key: string]: unknown;
}

export interface WaitForUserOptions {
  message?: string;
  target?: string | HTMLElement;
  /**
   * The DOM event that ends the wait, or `'press'` for any press of the target with a mouse, touch or
   * keyboard. Prefer `'press'` for buttons: many menus and selects open before a `click` happens.
   */
  event?: WaitForUserEvent;
  position?: WaitForUserPosition;
  predicate?: (context: WaitForUserContext) => boolean | Promise<boolean>;
  timeout?: number;
  pollInterval?: number;
  showOverlay?: boolean;
  speak?: boolean;
  /** Wait for speech/TTS playback to finish before continuing after the user resumes. */
  waitUntilFinished?: boolean;
  speech?: WaitForUserSpeechOptions;
  spotlight?: boolean;
  backdrop?: boolean;
  targetPadding?: number;
  /** Spotlight frame border radius in pixels. */
  spotlightBorderRadius?: number;
  pauseEffects?: boolean;
  resumeLabel?: string;
  cancelLabel?: string;
  onResume?: (result: WaitForUserResult, context: WaitForUserContext) => void;
  onTimeout?: (context: WaitForUserContext) => void;
  onCancel?: (result: WaitForUserResult, context: WaitForUserContext) => void;
}

export interface WaitForUserPositionerContext {
  cursor: Cursor;
  cursorElement: HTMLElement;
  targetElement: HTMLElement | null;
  targetPadding: number;
  overlayElement: HTMLElement;
  panelElement: HTMLElement;
  position: WaitForUserPosition;
  options?: WaitForUserOptions;
}

export type WaitForUserPositionerCleanup = () => void;

export type WaitForUserPositioner = (
  context: WaitForUserPositionerContext,
) => void | WaitForUserPositionerCleanup | Promise<void | WaitForUserPositionerCleanup>;

export interface WaitForUserPluginOptions {
  defaultPosition?: WaitForUserPosition;
  defaultSpeak?: boolean;
  positioner?: WaitForUserPositioner;
}

interface FloatingWaitForUserProvider {
  getWaitForUserPositioner: () => WaitForUserPositioner | undefined;
}

// Augment the module that declares Cursor; augmenting the package root does not merge.
declare module '@cursor.js/core/augment' {
  interface Cursor {
    waitForUser(options?: WaitForUserOptions): this;
  }
}

interface ActiveWaitSession {
  resume: (value?: unknown) => void;
  cancel: (value?: unknown) => void;
}

const DEFAULT_POLL_INTERVAL = 50;
const PANEL_TARGET_GAP = 14;
const PANEL_VIEWPORT_PADDING = 16;

export class WaitForUserPlugin implements CursorPlugin {
  name = 'wait-for-user';
  private cursor: Cursor | null = null;
  private activeSession: ActiveWaitSession | null = null;
  private options: Required<Omit<WaitForUserPluginOptions, 'positioner'>> & {
    positioner?: WaitForUserPositioner;
  };

  constructor(options: WaitForUserPluginOptions = {}) {
    this.options = {
      defaultPosition: options.defaultPosition ?? 'bottom',
      defaultSpeak: options.defaultSpeak ?? true,
      positioner: options.positioner,
    };
  }

  install(cursor: Cursor) {
    this.cursor = cursor;

    // Added to this cursor only, because another one can have a plugin with other options.
    cursor.waitForUser = (options) => cursor.addStep(() => this.waitForUser(cursor, options));
  }

  resume(value?: unknown) {
    this.activeSession?.resume(value);
  }

  cancel(value?: unknown) {
    this.activeSession?.cancel(value);
  }

  onDestroy() {
    this.cancel();
  }

  private waitForUser(cursor: Cursor, options: WaitForUserOptions = {}): Promise<void> {
    const position = options.position ?? this.options.defaultPosition;
    const positioner = this.resolvePositioner(cursor);
    const showOverlay =
      options.showOverlay ??
      Boolean(
        options.message ||
        options.resumeLabel ||
        options.cancelLabel ||
        options.spotlight ||
        options.backdrop,
      );
    const pollInterval = options.pollInterval ?? DEFAULT_POLL_INTERVAL;
    const overlayElement = showOverlay ? this.createOverlay(options) : null;
    const panelElement = overlayElement ? this.getPanel(overlayElement) : null;
    const spotlightPlugin = this.getSpotlightPlugin(cursor);
    let lastEvent: Event | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let predicateTimerId: ReturnType<typeof setTimeout> | null = null;
    let spotlightTimerId: ReturnType<typeof setTimeout> | null = null;
    let cursorTrackingTimerId: ReturnType<typeof setTimeout> | null = null;
    let resolved = false;
    const wasPaused = cursor.isGlobalPaused;
    const targetPadding = options.targetPadding ?? 12;
    let positionCleanup: WaitForUserPositionerCleanup | null = null;

    if (overlayElement) {
      document.body.appendChild(overlayElement);
    }

    if (options.pauseEffects && !wasPaused) {
      cursor.pause();
    }

    const speechPromise =
      options.message && (options.speak ?? this.options.defaultSpeak)
        ? cursor.emitAsync('speech_requested', options.message, {
            speak: options.speak,
            waitUntilFinished: options.waitUntilFinished ?? false,
            speech: options.speech,
          })
        : Promise.resolve();

    const waitPromise = new Promise<void>((resolve) => {
      const cleanupFns: Array<() => void> = [];

      const getTarget = (): HTMLElement | null => this.resolveTarget(options.target);

      const getContext = (): WaitForUserContext => ({
        cursor,
        target: getTarget(),
        overlayElement,
        panelElement,
        spotlightElement: spotlightPlugin?.getElement() ?? null,
        spotlightPlugin,
        lastEvent,
      });

      const cleanup = () => {
        cleanupFns.forEach((fn) => fn());
        cleanupFns.length = 0;

        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }

        if (predicateTimerId) {
          clearTimeout(predicateTimerId);
          predicateTimerId = null;
        }

        if (spotlightTimerId) {
          clearTimeout(spotlightTimerId);
          spotlightTimerId = null;
        }

        if (cursorTrackingTimerId) {
          clearTimeout(cursorTrackingTimerId);
          cursorTrackingTimerId = null;
        }

        positionCleanup?.();
        positionCleanup = null;

        spotlightPlugin?.hide();

        overlayElement?.remove();
        this.activeSession = null;

        if (options.pauseEffects && !wasPaused) {
          cursor.play();
        }
      };

      const finalize = (result: WaitForUserResult) => {
        if (resolved) return;
        resolved = true;

        const context = getContext();

        cleanup();

        if (result.reason === 'timeout') {
          options.onTimeout?.(context);
        }

        if (result.reason === 'cancel') {
          options.onCancel?.(result, context);
        } else {
          options.onResume?.(result, context);
        }

        resolve();
      };

      this.activeSession = {
        resume: (value?: unknown) => {
          finalize({
            reason: 'manual',
            target: getTarget(),
            value,
          });
        },
        cancel: (value?: unknown) => {
          finalize({
            reason: 'cancel',
            target: getTarget(),
            value,
          });
        },
      };

      if (options.resumeLabel && overlayElement) {
        const resumeButton = this.createButton(options.resumeLabel, 'primary');
        resumeButton.addEventListener('click', () => {
          this.resume();
        });
        this.getPanel(overlayElement).appendChild(resumeButton);
      }

      if (options.cancelLabel && overlayElement) {
        const cancelButton = this.createButton(options.cancelLabel, 'secondary');
        cancelButton.addEventListener('click', () => {
          this.cancel();
        });
        this.getPanel(overlayElement).appendChild(cancelButton);
      }

      if (options.event) {
        const unsubscribe = this.bindEventListener(options, (eventTarget, event) => {
          lastEvent = event;
          void this.evaluatePredicate(options.predicate, getContext()).then((predicateMatched) => {
            if (!predicateMatched) return;

            finalize({
              reason: 'event',
              event,
              target: eventTarget,
            });
          });
        });
        cleanupFns.push(unsubscribe);
      }

      if (overlayElement && panelElement) {
        void this.positionOverlay(
          cursor,
          overlayElement,
          panelElement,
          position,
          options,
          targetPadding,
          getTarget,
          positioner,
        ).then((cleanup) => {
          positionCleanup = cleanup;

          if ((position === 'cursor' || getTarget()) && !positioner) {
            const updatePanel = () => {
              if (resolved) return;
              if (position === 'cursor' && !getTarget()) {
                this.positionCursorPanel(cursor, panelElement);
              } else {
                this.positionTargetPanel(getTarget(), panelElement, targetPadding);
              }
              cursorTrackingTimerId = setTimeout(updatePanel, 16);
            };

            updatePanel();
          }
        });
      }

      if (options.predicate) {
        const checkPredicate = () => {
          void this.evaluatePredicate(options.predicate, getContext()).then((matched) => {
            if (resolved) return;

            if (matched) {
              finalize({
                reason: 'predicate',
                event: lastEvent ?? undefined,
                target: getTarget(),
              });
              return;
            }

            predicateTimerId = setTimeout(checkPredicate, pollInterval);
          });
        };

        predicateTimerId = setTimeout(checkPredicate, pollInterval);
      }

      if (options.spotlight || options.backdrop) {
        if (!spotlightPlugin) {
          console.warn(
            '[WaitForUserPlugin] spotlight/backdrop requested, but SpotlightPlugin is not installed.',
          );
        }
      }

      if (spotlightPlugin && (options.spotlight || options.backdrop)) {
        const updateSpotlight = () => {
          if (resolved) return;
          spotlightPlugin.show(getTarget(), this.getSpotlightOptions(options, targetPadding));
          spotlightTimerId = setTimeout(updateSpotlight, pollInterval);
        };

        updateSpotlight();
      }

      if (typeof options.timeout === 'number' && options.timeout >= 0) {
        timeoutId = setTimeout(() => {
          finalize({
            reason: 'timeout',
            event: lastEvent ?? undefined,
            target: getTarget(),
          });
        }, options.timeout);
      }
    });

    let skip = () => {};
    let stop = () => {};
    const skipped = new Promise<void>((resolve) => {
      // They also end the step when the narration has not ended.
      skip = () => {
        this.resume();
        resolve();
      };
      stop = () => {
        this.cancel();
        resolve();
      };
    });
    cursor.on('next', skip);
    cursor.on('cancel', stop);

    return Promise.race([skipped, Promise.all([speechPromise, waitPromise])])
      .then(() => {})
      .finally(() => {
        // Not returned: a promise would wait for the cursor
        cursor.off('next', skip);
        cursor.off('cancel', stop);
      });
  }

  private async evaluatePredicate(
    predicate: WaitForUserOptions['predicate'],
    context: WaitForUserContext,
  ): Promise<boolean> {
    if (!predicate) {
      return true;
    }

    return Boolean(await predicate(context));
  }

  private bindEventListener(
    options: WaitForUserOptions,
    listener: (eventTarget: EventTarget | null, event: Event) => void,
  ): () => void {
    const eventName = options.event ?? 'click';

    if (eventName === 'press' && this.cursor) {
      return this.cursor.listenForPress(
        options.target ?? document.documentElement,
        (event, element) => listener(element, event),
      );
    }

    if (typeof options.target === 'string') {
      const delegatedListener = (event: Event) => {
        const matchedTarget = this.matchSelectorTarget(event, options.target as string);
        if (!matchedTarget) return;
        listener(matchedTarget, event);
      };

      document.addEventListener(eventName, delegatedListener);
      return () => {
        document.removeEventListener(eventName, delegatedListener);
      };
    }

    const target = this.resolveTarget(options.target) ?? document;
    const directListener = (event: Event) => {
      listener(event.currentTarget, event);
    };

    target.addEventListener(eventName, directListener);
    return () => {
      target.removeEventListener(eventName, directListener);
    };
  }

  private resolveTarget(target: WaitForUserOptions['target']): HTMLElement | null {
    if (!target) return null;
    if (typeof target === 'string') {
      const element = this.cursor?.findElement(target);
      return element instanceof HTMLElement ? element : null;
    }

    return target instanceof HTMLElement ? target : null;
  }

  private matchSelectorTarget(event: Event, selector: string): HTMLElement | null {
    const eventTarget = event.target;
    if (!(eventTarget instanceof Element)) return null;

    const matched = eventTarget.closest(selector);
    return matched instanceof HTMLElement ? matched : null;
  }

  private createOverlay(options: WaitForUserOptions): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = 'cursor-js-wait-for-user-overlay';

    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '100001',
      pointerEvents: 'none',
    });

    const panel = document.createElement('div');
    panel.className = 'cursor-js-wait-for-user-panel';

    Object.assign(panel.style, {
      position: 'fixed',
      left: '50%',
      bottom: '32px',
      transform: 'translateX(-50%)',
      minWidth: '260px',
      maxWidth: 'min(420px, calc(100vw - 32px))',
      padding: '14px 16px',
      borderRadius: '16px',
      background: 'rgba(15, 23, 42, 0.92)',
      color: '#f8fafc',
      boxShadow: '0 18px 48px rgba(15, 23, 42, 0.32)',
      border: '1px solid rgba(148, 163, 184, 0.28)',
      display: 'flex',
      flexWrap: 'wrap',
      gap: '10px',
      alignItems: 'center',
      justifyContent: 'flex-start',
      pointerEvents: 'auto',
      fontFamily: 'sans-serif',
    });

    if (options.message) {
      const message = document.createElement('div');
      message.textContent = options.message;
      Object.assign(message.style, {
        flexBasis: '100%',
        fontSize: '14px',
        lineHeight: '1.5',
      });
      panel.appendChild(message);
    }

    overlay.appendChild(panel);
    return overlay;
  }

  private async positionOverlay(
    cursor: Cursor,
    overlayElement: HTMLElement,
    panelElement: HTMLElement,
    position: WaitForUserPosition,
    options: WaitForUserOptions,
    targetPadding: number,
    getTarget: () => HTMLElement | null,
    positioner?: WaitForUserPositioner,
  ): Promise<WaitForUserPositionerCleanup | null> {
    if (positioner) {
      const cleanup = await positioner({
        cursor,
        cursorElement: cursor.cursor.el,
        targetElement: getTarget(),
        targetPadding,
        overlayElement,
        panelElement,
        position,
        options,
      });

      return cleanup || null;
    }

    panelElement.style.bottom = '';
    panelElement.style.top = '';
    panelElement.style.left = '';
    panelElement.style.transform = '';
    panelElement.style.maxWidth = 'min(420px, calc(100vw - 32px))';

    if (position === 'cursor') {
      this.positionCursorPanel(cursor, panelElement);
      return null;
    }

    const target = getTarget();
    if (target) {
      this.positionTargetPanel(target, panelElement, targetPadding);
      return null;
    }

    if (position === 'bottom') {
      Object.assign(panelElement.style, {
        position: 'fixed',
        left: '50%',
        bottom: '32px',
        transform: 'translateX(-50%)',
      });
      return null;
    }

    if (position === 'center') {
      Object.assign(panelElement.style, {
        position: 'fixed',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      });
      return null;
    }

    Object.assign(panelElement.style, {
      position: 'fixed',
      left: '50%',
      bottom: '48px',
      transform: 'translateX(-50%)',
      maxWidth: 'min(640px, calc(100vw - 32px))',
    });

    return null;
  }

  private positionCursorPanel(cursor: Cursor, panelElement: HTMLElement) {
    const cursorRect = cursor.cursor.el.getBoundingClientRect();
    const panelRect = panelElement.getBoundingClientRect();
    const x = cursorRect.left + 30;
    const y = cursorRect.top - 10;
    const padding = 8;
    const maxX = window.innerWidth - panelRect.width - padding;
    const maxY = window.innerHeight - panelRect.height - padding;
    const minX = padding;
    const minY = padding;

    Object.assign(panelElement.style, {
      position: 'fixed',
      left: `${this.clamp(x, minX, maxX)}px`,
      top: `${this.clamp(y, minY, maxY)}px`,
      transform: '',
    });
  }

  private positionTargetPanel(
    target: HTMLElement | null,
    panelElement: HTMLElement,
    targetPadding = 0,
  ) {
    if (!target) return;

    const targetRect = target.getBoundingClientRect();
    const panelRect = panelElement.getBoundingClientRect();
    const maxWidth = Math.min(420, window.innerWidth - PANEL_VIEWPORT_PADDING * 2);
    const width = Math.min(panelRect.width || 260, maxWidth);
    const minLeft = PANEL_VIEWPORT_PADDING;
    const maxLeft = window.innerWidth - width - PANEL_VIEWPORT_PADDING;
    const left = this.clamp(targetRect.left - targetPadding, minLeft, maxLeft);
    const belowTop = targetRect.bottom + PANEL_TARGET_GAP;
    const aboveTop = targetRect.top - panelRect.height - PANEL_TARGET_GAP;
    const hasRoomBelow = belowTop + panelRect.height <= window.innerHeight - PANEL_VIEWPORT_PADDING;
    const top = hasRoomBelow ? belowTop : Math.max(PANEL_VIEWPORT_PADDING, aboveTop);

    Object.assign(panelElement.style, {
      position: 'fixed',
      left: `${left}px`,
      top: `${top}px`,
      bottom: '',
      width: `${width}px`,
      maxWidth: `calc(100vw - ${PANEL_VIEWPORT_PADDING * 2}px)`,
      transform: '',
    });
  }

  private createButton(label: string, variant: 'primary' | 'secondary'): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;

    Object.assign(button.style, {
      border: 'none',
      borderRadius: '999px',
      padding: '8px 14px',
      fontSize: '13px',
      fontWeight: '600',
      cursor: 'pointer',
      background: variant === 'primary' ? '#f97316' : 'rgba(148, 163, 184, 0.22)',
      color: '#f8fafc',
    });

    return button;
  }

  private getPanel(overlayElement: HTMLElement): HTMLElement {
    const panel = overlayElement.querySelector('.cursor-js-wait-for-user-panel');
    if (!(panel instanceof HTMLElement)) {
      throw new Error('WaitForUserPlugin panel is missing.');
    }

    return panel;
  }

  private getSpotlightPlugin(cursor: Cursor) {
    const plugin = cursor.getPlugin('spotlight');
    return plugin instanceof SpotlightPlugin ? plugin : null;
  }

  private getSpotlightOptions(options: WaitForUserOptions, padding: number): SpotlightOptions {
    return {
      backdrop: options.backdrop ?? options.spotlight ?? true,
      padding,
      borderRadius: options.spotlightBorderRadius ?? 16,
    };
  }

  private clamp(value: number, min: number, max: number) {
    if (max < min) return min;
    return Math.min(Math.max(value, min), max);
  }

  private resolvePositioner(cursor: Cursor): WaitForUserPositioner | undefined {
    if (this.options.positioner) {
      return this.options.positioner;
    }

    const floatingPlugin = cursor.getPlugin('floating');
    return isFloatingWaitForUserProvider(floatingPlugin)
      ? floatingPlugin.getWaitForUserPositioner()
      : undefined;
  }
}

function isFloatingWaitForUserProvider(plugin: unknown): plugin is FloatingWaitForUserProvider {
  return (
    typeof plugin === 'object' &&
    plugin !== null &&
    'getWaitForUserPositioner' in plugin &&
    typeof plugin.getWaitForUserPositioner === 'function'
  );
}
