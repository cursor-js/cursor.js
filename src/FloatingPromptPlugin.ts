import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
  type Middleware,
  type Placement,
  type Strategy,
} from '@floating-ui/dom';
import {
  PromptPlugin,
  type PromptPluginOptions,
  type PromptPositioner,
  type PromptPositionerContext,
} from '@cursor.js/core';

export interface FloatingPromptPluginOptions extends Omit<PromptPluginOptions, 'positioner'> {
  /** Preferred prompt placement relative to the cursor. Default is "bottom-start". */
  placement?: Placement;
  /** CSS positioning strategy passed to Floating UI. Default is "fixed". */
  strategy?: Strategy;
  /** Gap between the cursor and the prompt in pixels. Default is 8. */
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

export class FloatingPromptPlugin extends PromptPlugin {
  constructor(options: FloatingPromptPluginOptions = {}) {
    super({
      ...options,
      positioner: createFloatingPromptPositioner(options),
    });
  }
}

export function createFloatingPromptPositioner(
  options: FloatingPromptPluginOptions = {},
): PromptPositioner {
  const placement = options.placement ?? 'bottom-start';
  const strategy = options.strategy ?? 'fixed';
  const middleware = options.middleware ?? createMiddleware(options);

  return ({ cursorElement, promptElement }: PromptPositionerContext) => {
    promptElement.style.position = strategy;
    promptElement.style.bottom = '';
    promptElement.style.transform = '';

    const update = () => {
      void computePosition(cursorElement, promptElement, {
        placement,
        strategy,
        middleware,
      }).then(({ x, y }) => {
        Object.assign(promptElement.style, {
          left: `${x}px`,
          top: `${y}px`,
        });
      });
    };

    update();

    if (options.autoUpdate === false) {
      return;
    }

    return autoUpdate(cursorElement, promptElement, update);
  };
}

function createMiddleware(options: FloatingPromptPluginOptions): Middleware[] {
  const middleware: Middleware[] = [
    offset({ mainAxis: options.offset ?? 8, crossAxis: options.crossAxisOffset ?? 8 }),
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
