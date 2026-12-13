import type { Cursor, CursorPlugin, CursorPoint } from '@cursor.js/core';

export interface OutlinePluginOptions {
  /** Duration to complete the drawing in milliseconds. Default is 1000. */
  duration?: number;
  /** Number of points/steps used to smoothly draw the shape. Default is 50. */
  resolution?: number;
  /** Number of times the cursor loops over the shape. Default is 1.0. */
  loopCount?: number;
  /** The type of shape to draw. */
  type?: 'circle' | 'underline';
}

// Augment the module that declares Cursor; augmenting the package root does not merge.
declare module '@cursor.js/core/augment' {
  interface Cursor {
    outlineCircle(target: string, options?: OutlinePluginOptions): this;
    outlineUnderline(target: string, options?: OutlinePluginOptions): this;
  }
}

export class OutlinePlugin implements CursorPlugin {
  name = 'outline';
  private options: OutlinePluginOptions;
  private cursor!: Cursor;
  private isDestroyed = false;

  constructor(options: OutlinePluginOptions = {}) {
    this.options = {
      duration: 1000,
      resolution: 50,
      loopCount: 1.0,
      type: 'circle',
      ...options,
    };
  }

  install(cursor: Cursor) {
    this.cursor = cursor;
    const plugin = this;

    // @ts-ignore Prototype extension follows the existing plugin pattern in this codebase.
    cursor.constructor.prototype.outlineCircle = function (
      selector: string,
      opts?: OutlinePluginOptions,
    ) {
      return plugin.outline(selector, { ...opts, type: 'circle' });
    };

    // @ts-ignore Prototype extension follows the existing plugin pattern in this codebase.
    cursor.constructor.prototype.outlineUnderline = function (
      selector: string,
      opts?: OutlinePluginOptions,
    ) {
      return plugin.outline(selector, { ...opts, type: 'underline' });
    };
  }

  onDestroy() {
    this.isDestroyed = true;
  }

  private outline(selector: string, opts?: OutlinePluginOptions): Cursor {
    const config = { ...this.options, ...opts };

    this.cursor.addStep(async () => {
      const element = this.cursor.findElement(selector);
      if (!(element instanceof Element)) {
        return;
      }

      const points = this.buildPoints(element, config);
      if (points.length === 0) {
        return;
      }

      await this.cursor.glideTo(points[0].x, points[0].y);

      const delayPerStep = (config.duration || 1000) / Math.max(points.length - 1, 1);
      const speedMultiplier = this.cursor.getSpeed();

      for (const point of points) {
        if (this.isDestroyed) {
          break;
        }

        await this.cursor.sleep(delayPerStep / speedMultiplier);
        this.cursor.teleportTo(point.x, point.y);
      }
    });

    return this.cursor;
  }

  private buildPoints(element: Element, config: OutlinePluginOptions): CursorPoint[] {
    const rect = element.getBoundingClientRect();
    const points: CursorPoint[] = [];
    const loopCount = config.loopCount || 1;
    const resolution = config.resolution || 50;
    const steps = resolution * Math.ceil(loopCount);

    if (config.type === 'underline') {
      const startX = rect.left + window.scrollX;
      const startY = rect.bottom + window.scrollY + 5;
      const endX = rect.right + window.scrollX;

      for (let i = 0; i <= steps; i++) {
        const rawProgress = (i / steps) * loopCount;
        const currentLoopX = rawProgress % 1;
        const direction = Math.floor(rawProgress) % 2;
        const progress = direction === 1 ? 1 - currentLoopX : currentLoopX;
        const smoothedProgress = Math.sin(progress * (Math.PI / 2));

        points.push({
          x: startX + (endX - startX) * smoothedProgress,
          y: startY,
        });
      }

      return points;
    }

    const paddingX = 20;
    const paddingY = 20;
    const radiusX = rect.width / 2 + paddingX;
    const radiusY = rect.height / 2 + paddingY;
    const centerX = rect.left + window.scrollX + rect.width / 2;
    const centerY = rect.top + window.scrollY + rect.height / 2;
    const totalAngle = Math.PI * 2 * loopCount;
    const startAngleOffset = -Math.PI / 2;

    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * totalAngle;
      points.push({
        x: centerX + Math.cos(angle + startAngleOffset) * radiusX,
        y: centerY + Math.sin(angle + startAngleOffset) * radiusY,
      });
    }

    return points;
  }
}
