import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
  type Middleware,
  type Placement,
  type ReferenceElement,
  type Strategy,
  type VirtualElement,
} from '@floating-ui/dom';
import type {
  CursorPlugin,
  PromptPositioner,
  PromptPositionerContext,
  SayPositioner,
  SayPositionerContext,
} from '@cursor.js/core';
import type { WaitForUserPositioner, WaitForUserPositionerContext } from './WaitForUserPlugin.js';

export interface FloatingPositionerOptions {
  /** Preferred panel placement relative to the cursor. Default is "bottom-start". */
  placement?: Placement;
  /** CSS positioning strategy passed to Floating UI. Default is "fixed". */
  strategy?: Strategy;
  /** Gap between the cursor and the floating element in pixels. Default is 8. */
  offset?: number;
  /** Horizontal nudge for top/bottom placements in pixels. Default is 8. */
  crossAxisOffset?: number;
  /** Viewport padding used by flip and shift middleware. Default is 8. */
  padding?: number;
  /** Enable Floating UI flip middleware. Default is true. */
  flip?: boolean;
  /** Placement fallback order used when the preferred placement overflows. */
  fallbackPlacements?: Placement[];
  /** Enable Floating UI shift middleware. Default is true. */
  shift?: boolean;
  /** Reposition while the cursor, viewport, or layout changes. Default is true. */
  autoUpdate?: boolean;
  /** Custom Floating UI middleware. Overrides offset, flip and shift options when provided. */
  middleware?: Middleware[];
}

type FloatingFeatureOptions = boolean | FloatingPositionerOptions | undefined;

export interface FloatingPluginOptions extends FloatingPositionerOptions {
  /** Enable or configure Floating UI for SayPlugin. Default is true. */
  say?: FloatingFeatureOptions;
  /** Enable or configure Floating UI for PromptPlugin. Default is true. */
  prompt?: FloatingFeatureOptions;
  /** Enable or configure Floating UI for WaitForUserPlugin. Default is true. */
  waitForUser?: FloatingFeatureOptions;
}

export class FloatingPlugin implements CursorPlugin {
  name = 'floating';
  private options: FloatingPluginOptions;

  constructor(options: FloatingPluginOptions = {}) {
    this.options = options;
  }

  install() {}

  getSayPositioner(): SayPositioner | undefined {
    const options = resolveFeatureOptions(this.options, this.options.say);
    return options ? createFloatingSayPositioner(options) : undefined;
  }

  getPromptPositioner(): PromptPositioner | undefined {
    const options = resolveFeatureOptions(this.options, this.options.prompt);
    return options ? createFloatingPromptPositioner(options) : undefined;
  }

  getWaitForUserPositioner(): WaitForUserPositioner | undefined {
    const options = resolveFeatureOptions(this.options, this.options.waitForUser);
    return options ? createFloatingWaitForUserPositioner(options) : undefined;
  }
}

export function createFloatingSayPositioner(
  options: FloatingPositionerOptions = {},
): SayPositioner {
  return createFloatingElementPositioner(
    options,
    (context: SayPositionerContext) => context.bubbleElement,
  );
}

export function createFloatingPromptPositioner(
  options: FloatingPositionerOptions = {},
): PromptPositioner {
  return createFloatingElementPositioner(
    options,
    (context: PromptPositionerContext) => context.promptElement,
  );
}

export function createFloatingWaitForUserPositioner(
  options: FloatingPositionerOptions = {},
): WaitForUserPositioner {
  return createFloatingElementPositioner(
    options,
    (context: WaitForUserPositionerContext) => context.panelElement,
  );
}

function resolveFeatureOptions(
  baseOptions: FloatingPluginOptions,
  feature: FloatingFeatureOptions,
): FloatingPositionerOptions | null {
  if (feature === false) {
    return null;
  }

  const sharedOptions: FloatingPositionerOptions = {
    placement: baseOptions.placement,
    strategy: baseOptions.strategy,
    offset: baseOptions.offset,
    crossAxisOffset: baseOptions.crossAxisOffset,
    padding: baseOptions.padding,
    flip: baseOptions.flip,
    fallbackPlacements: baseOptions.fallbackPlacements,
    shift: baseOptions.shift,
    autoUpdate: baseOptions.autoUpdate,
    middleware: baseOptions.middleware,
  };

  if (!feature || feature === true) {
    return sharedOptions;
  }

  return {
    ...sharedOptions,
    ...feature,
    fallbackPlacements: feature.fallbackPlacements ?? sharedOptions.fallbackPlacements,
    middleware: feature.middleware ?? sharedOptions.middleware,
  };
}

function createFloatingElementPositioner<
  TContext extends {
    cursorElement: HTMLElement;
    targetElement?: HTMLElement | null;
    targetPadding?: number;
  },
>(options: FloatingPositionerOptions, getFloatingElement: (context: TContext) => HTMLElement) {
  const placement = options.placement ?? 'bottom-start';
  const strategy = options.strategy ?? 'fixed';

  return (context: TContext) => {
    const floatingElement = getFloatingElement(context);
    const hasTarget = Boolean(context.targetElement);
    const referenceElement = getReferenceElement(context);
    const middleware = options.middleware ?? createMiddleware(options, hasTarget);

    floatingElement.style.position = strategy;
    floatingElement.style.bottom = '';
    floatingElement.style.transform = '';

    const update = () => {
      void computePosition(referenceElement, floatingElement, {
        placement,
        strategy,
        middleware,
      }).then(({ x, y }) => {
        Object.assign(floatingElement.style, {
          left: `${x}px`,
          top: `${y}px`,
        });
      });
    };

    update();

    if (options.autoUpdate === false) {
      return;
    }

    return autoUpdate(referenceElement, floatingElement, update);
  };
}

function getReferenceElement(context: {
  cursorElement: HTMLElement;
  targetElement?: HTMLElement | null;
  targetPadding?: number;
}): ReferenceElement {
  if (!context.targetElement) {
    return context.cursorElement;
  }

  const padding = context.targetPadding ?? 0;

  if (padding <= 0) {
    return context.targetElement;
  }

  const virtualReference: VirtualElement = {
    contextElement: context.targetElement,
    getBoundingClientRect: () => {
      const rect = context.targetElement!.getBoundingClientRect();

      return {
        x: rect.x - padding,
        y: rect.y - padding,
        left: rect.left - padding,
        top: rect.top - padding,
        right: rect.right + padding,
        bottom: rect.bottom + padding,
        width: rect.width + padding * 2,
        height: rect.height + padding * 2,
      };
    },
  };

  return virtualReference;
}

function createMiddleware(options: FloatingPositionerOptions, hasTarget = false): Middleware[] {
  const middleware: Middleware[] = [
    offset({
      mainAxis: options.offset ?? 8,
      crossAxis: options.crossAxisOffset ?? (hasTarget ? 0 : 8),
    }),
  ];
  const padding = options.padding ?? 8;

  if (options.flip !== false) {
    middleware.push(
      flip({
        padding,
        fallbackPlacements: options.fallbackPlacements ?? ['bottom-end', 'top-start', 'top-end'],
      }),
    );
  }

  if (options.shift !== false) {
    middleware.push(shift({ padding }));
  }

  return middleware;
}
