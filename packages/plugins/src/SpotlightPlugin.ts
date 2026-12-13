import type { Cursor, CursorPlugin } from '@cursor.js/core';

export interface SpotlightOptions {
  /** Adds a dimmed backdrop around the highlighted target. Default is true. */
  backdrop?: boolean;
  /** Extra padding around the target in pixels. Default is 12. */
  padding?: number;
  /** Border radius for the spotlight frame in pixels. Default is 16. */
  borderRadius?: number;
  /** Border color used for the spotlight frame. */
  borderColor?: string;
  /** Backdrop color used outside the spotlight frame. */
  backdropColor?: string;
}

// Augment the module that declares Cursor; augmenting the package root does not merge.
declare module '@cursor.js/core/augment' {
  interface Cursor {
    spotlight(target: string | HTMLElement, options?: SpotlightOptions): this;
    removeSpotlight(): this;
  }
}

const DEFAULT_OPTIONS: Required<SpotlightOptions> = {
  backdrop: true,
  padding: 12,
  borderRadius: 16,
  borderColor: 'rgba(251, 146, 60, 0.95)',
  backdropColor: 'rgba(15, 23, 42, 0.58)',
};

export class SpotlightPlugin implements CursorPlugin {
  name = 'spotlight';
  private spotlightElement: HTMLElement | null = null;
  private cursor: Cursor | null = null;

  install(cursor: Cursor) {
    this.cursor = cursor;

    // @ts-ignore Prototype extension follows the existing plugin pattern in this codebase.
    cursor.constructor.prototype.spotlight = function (
      target: string | HTMLElement,
      options?: SpotlightOptions,
    ) {
      return this.addStep(async () => {
        const plugin = this.getPlugin('spotlight');
        if (plugin instanceof SpotlightPlugin) {
          plugin.show(target, options);
        }
      });
    };

    // @ts-ignore Prototype extension follows the existing plugin pattern in this codebase.
    cursor.constructor.prototype.removeSpotlight = function () {
      return this.addStep(async () => {
        const plugin = this.getPlugin('spotlight');
        if (plugin instanceof SpotlightPlugin) {
          plugin.hide();
        }
      });
    };
  }

  show(target: string | HTMLElement | null, options: SpotlightOptions = {}) {
    const element = this.resolveTarget(target);
    if (!element) {
      this.hide();
      return null;
    }

    const config = { ...DEFAULT_OPTIONS, ...options };
    const spotlight = this.ensureElement();
    const rect = element.getBoundingClientRect();

    spotlight.style.display = 'block';
    spotlight.style.left = `${rect.left - config.padding}px`;
    spotlight.style.top = `${rect.top - config.padding}px`;
    spotlight.style.width = `${rect.width + config.padding * 2}px`;
    spotlight.style.height = `${rect.height + config.padding * 2}px`;
    spotlight.style.borderRadius = `${config.borderRadius}px`;
    spotlight.style.borderColor = config.borderColor;
    spotlight.style.boxShadow = config.backdrop
      ? `0 0 0 9999px ${config.backdropColor}`
      : `0 0 0 1px ${config.borderColor}`;

    return spotlight;
  }

  hide() {
    this.spotlightElement?.remove();
    this.spotlightElement = null;
  }

  getElement() {
    return this.spotlightElement;
  }

  onDestroy() {
    this.hide();
  }

  private ensureElement() {
    if (this.spotlightElement) {
      return this.spotlightElement;
    }

    const spotlight = document.createElement('div');
    spotlight.className = 'cursor-js-spotlight';

    Object.assign(spotlight.style, {
      position: 'fixed',
      border: '2px solid rgba(251, 146, 60, 0.95)',
      boxSizing: 'border-box',
      pointerEvents: 'none',
      transition: 'all 120ms ease-out',
      zIndex: '100000',
    });

    document.body.appendChild(spotlight);
    this.spotlightElement = spotlight;
    return spotlight;
  }

  private resolveTarget(target: string | HTMLElement | null | undefined): HTMLElement | null {
    if (!target) return null;

    if (typeof target === 'string') {
      // show() also works on its own, before the plugin is installed.
      const element = this.cursor
        ? this.cursor.findElement(target)
        : document.querySelector(target);
      return element instanceof HTMLElement ? element : null;
    }

    return target instanceof HTMLElement ? target : null;
  }
}
