import type { CursorPlugin, Cursor } from '@cursor.js/core';

export interface TrailPluginOptions {
  length?: number;
  thickness?: number;
  color?: string; // Used if you want a single color (fallback)
  colors?: string[]; // Pass an array of colors like ["#0099FF", "#52BAFF", "#ADE0FF", "#FFFFFF"] for multi-layered tails
  smoothing?: number; // 0 to 100 interpolation smoothing
  fadeDuration?: number; // Kept for backwards compatibility
}

export class TrailPlugin implements CursorPlugin {
  name = 'trail';

  private options: Required<Omit<TrailPluginOptions, 'colors'>> & { colors?: string[] };
  private svg: SVGSVGElement | null = null;
  private paths: Array<{ el: SVGPathElement; points: { x: number; y: number }[] }> = [];

  private mousePosition: { x: number; y: number } | null = null;
  private smoothPointer: { x: number; y: number } | null = null;
  private animationFrameId: number | null = null;
  private cursor: Cursor | null = null;
  private colorValues: string[] = [];

  constructor(options: TrailPluginOptions = {}) {
    this.options = {
      length: options.length ?? 40,
      thickness: options.thickness ?? 7,
      color: options.color ?? '#0099ff',
      colors: options.colors,
      smoothing: options.smoothing ?? 80,
      fadeDuration: options.fadeDuration ?? 500,
    };

    if (this.options.colors && this.options.colors.length > 0) {
      // Reverse array to map to Framer's overlapping logic (bottom to top layers)
      this.colorValues = [...this.options.colors].reverse();
    } else {
      this.colorValues = [this.options.color];
    }
  }

  install(cursor: Cursor): void {
    this.cursor = cursor;
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    cursor.cursor.place(this.svg, 0, 0);
    this.svg.style.width = '1px';
    this.svg.style.height = '1px';
    this.svg.style.pointerEvents = 'none';
    this.svg.style.zIndex = '9999';
    this.svg.style.overflow = 'visible';

    // Create paths for each color layer
    for (let i = 0; i < this.colorValues.length; i++) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', this.colorValues[i]);
      path.setAttribute('stroke-width', this.options.thickness.toString());
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');

      this.svg.appendChild(path);
      this.paths.push({ el: path, points: [] });
    }

    document.body.appendChild(this.svg);
    this.loop();
  }

  private isIdle: boolean = false;
  private idleTimeout: any = null;

  private loop = (): void => {
    if (this.mousePosition && this.smoothPointer) {
      // Simple lerp calculation simulating GSAP ease/duration smoothing in Framer
      // smoothing = 100 -> slower lerp (smoother), smoothing = 0 -> instant lerp
      const lerpRatio = Math.max(0.05, 1 - this.options.smoothing / 100);

      const dx = this.mousePosition.x - this.smoothPointer.x;
      const dy = this.mousePosition.y - this.smoothPointer.y;

      this.smoothPointer.x += dx * lerpRatio;
      this.smoothPointer.y += dy * lerpRatio;

      const dist = Math.hypot(dx, dy);

      if (dist > 0.1) {
        // The points are page coordinates; a fixed drawing has to move against the scroll.
        if (this.svg) this.cursor?.cursor.place(this.svg, 0, 0);

        if (this.isIdle && this.svg) {
          this.isIdle = false;
          clearTimeout(this.idleTimeout);
          this.svg.style.transition = 'none';
          this.svg.style.opacity = '1';
        }

        for (let i = 0; i < this.paths.length; i++) {
          const pathData = this.paths[i];
          // Calculate proportional length per layer
          const totalPoints = Math.floor(
            (this.options.length / this.colorValues.length) * (this.colorValues.length - i),
          );

          // Add new interpolated point to the head
          pathData.points.unshift({ x: this.smoothPointer.x, y: this.smoothPointer.y });

          // Remove overflow points
          while (pathData.points.length > totalPoints) {
            pathData.points.pop();
          }

          this.updatePath(pathData);
        }
      } else {
        if (!this.isIdle && this.svg) {
          this.isIdle = true;
          // When idle, transition the opacity down over fadeDuration
          this.svg.style.transition = `opacity ${this.options.fadeDuration}ms ease-out`;
          this.svg.style.opacity = '0';

          // Optionally, smoothly pop the tail points here if a 'shrinking' behavior is preferred,
          // but fading out the frozen string looks very beautiful and satisfies fadeDuration perfectly!
        }
      }
    }

    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  private updatePath(pathData: { el: SVGPathElement; points: { x: number; y: number }[] }) {
    if (pathData.points.length > 1) {
      let d = `M ${pathData.points[0].x} ${pathData.points[0].y}`;
      for (let j = 1; j < pathData.points.length; j++) {
        d += ` L ${pathData.points[j].x} ${pathData.points[j].y}`;
      }
      pathData.el.setAttribute('d', d);
    }
  }

  onMove(x: number, y: number): void {
    this.mousePosition = { x, y };
    if (!this.smoothPointer) {
      // Initialize instantaneous position
      this.smoothPointer = { x, y };
    }
  }

  onDestroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    if (this.svg && this.svg.parentNode) {
      this.svg.parentNode.removeChild(this.svg);
    }
    this.svg = null;
    this.paths = [];
  }
}
